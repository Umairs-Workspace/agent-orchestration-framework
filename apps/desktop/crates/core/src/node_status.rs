//! Asking the `mesh ui` daemon this app supervises for `mesh status --json` (167/ADR-011).
//!
//! Starting `aof` to ask costs a whole program start every time; the daemon is already running and
//! answers the same document in milliseconds. This module forms the request and reads the reply as
//! bytes. The socket is the shell's.
//!
//! The document's declarations name commands this app will RUN, so it takes them from no process but
//! the one it started. Each start hands the daemon a fresh pair of keys in its environment: the request
//! shows `ask`, the reply must show `answer`. Another program that holds the port has neither.

/// The environment variable the pair is handed over in, as `<ask>.<answer>`.
pub const KEYS_ENV: &str = "AOF_NODE_STATUS_KEYS";

/// How long after its start the daemon may still be loading. Until then a refused connection is waited
/// out: starting a second `aof` to ask would load the same modules again, at the busiest moment.
pub const STARTUP_GRACE_MS: u64 = 45_000;

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct NodeStatusKeys {
    ask: String,
    answer: String,
}

impl NodeStatusKeys {
    /// A pair from a source of random 64-bit words.
    pub fn new(mut random: impl FnMut() -> u64) -> Self {
        let mut key = || format!("{:016x}{:016x}", random(), random());
        NodeStatusKeys { ask: key(), answer: key() }
    }

    pub fn env_value(&self) -> String {
        format!("{}.{}", self.ask, self.answer)
    }
}

/// What asking came to.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum Reply {
    /// The status document's text.
    Document(String),
    /// The daemon is not listening yet and is young enough to wait for.
    Starting,
    /// Ask by spawning `aof`: an older daemon without the route, another program on the port, a
    /// failed read.
    Unanswered,
}

/// HTTP/1.0, so the reply is its body up to the close and never chunked.
pub fn request(keys: &NodeStatusKeys, port: u16, declarations: bool) -> String {
    let query = if declarations { "?declarations=1" } else { "" };
    format!(
        "GET /api/mesh/node-status{query} HTTP/1.0\r\nHost: 127.0.0.1:{port}\r\nX-AOF-Node-Status-Ask: {}\r\nConnection: close\r\n\r\n",
        keys.ask
    )
}

/// The document in a complete reply, or `None` when it is not a 200 from the daemon that holds `keys`.
pub fn read_reply(keys: &NodeStatusKeys, reply: &[u8]) -> Option<String> {
    let split = reply.windows(4).position(|bytes| bytes == b"\r\n\r\n")?;
    let head = std::str::from_utf8(&reply[..split]).ok()?;
    let mut lines = head.split("\r\n");
    if lines.next()?.split(' ').nth(1) != Some("200") {
        return None;
    }
    let answered = lines
        .filter_map(|line| line.split_once(':'))
        .any(|(name, value)| name.eq_ignore_ascii_case("x-aof-node-status-answer") && value.trim() == keys.answer);
    if !answered {
        return None;
    }
    String::from_utf8(reply[split + 4..].to_vec()).ok()
}

/// What a connection that could not be made means, for a daemon started `age_ms` ago.
pub fn not_listening(age_ms: u64) -> Reply {
    if age_ms < STARTUP_GRACE_MS {
        Reply::Starting
    } else {
        Reply::Unanswered
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn keys() -> NodeStatusKeys {
        let mut next = 0;
        NodeStatusKeys::new(|| {
            next += 1;
            next
        })
    }
    const ASK: &str = "00000000000000010000000000000002";
    const ANSWER: &str = "00000000000000030000000000000004";

    #[test]
    fn the_request_shows_the_ask_and_never_the_answer() {
        assert_eq!(keys().env_value(), format!("{ASK}.{ANSWER}"));
        let asked = request(&keys(), 4181, true);
        assert!(asked.starts_with("GET /api/mesh/node-status?declarations=1 HTTP/1.0\r\nHost: 127.0.0.1:4181\r\n"));
        assert!(asked.contains(&format!("X-AOF-Node-Status-Ask: {ASK}\r\n")) && asked.ends_with("\r\n\r\n"));
        assert!(!asked.contains(ANSWER));
        assert!(request(&keys(), 4181, false).starts_with("GET /api/mesh/node-status HTTP/1.0\r\n"));
    }

    #[test]
    fn only_a_200_that_shows_the_answer_is_a_document() {
        let reply = |status: &str, header: &str| format!("HTTP/1.1 {status}\r\nContent-Type: application/json\r\n{header}\r\n{{\"nodes\":[]}}").into_bytes();
        let good = format!("x-aof-node-status-ANSWER: {ANSWER}\r\n");
        assert_eq!(read_reply(&keys(), &reply("200 OK", &good)).as_deref(), Some("{\"nodes\":[]}"));
        for (status, header) in [
            ("404 Not Found", good.as_str()),
            ("200 OK", ""),
            ("200 OK", "X-AOF-Node-Status-Answer: 00000000000000010000000000000002\r\n"),
        ] {
            assert_eq!(read_reply(&keys(), &reply(status, header)), None, "{status} {header}");
        }
        assert_eq!(read_reply(&keys(), b"HTTP/1.1 200 OK\r\nContent-Ty"), None, "cut short");
        assert_eq!(read_reply(&keys(), b""), None);
    }

    #[test]
    fn a_daemon_that_is_not_listening_yet_is_waited_for_and_an_old_one_is_not() {
        assert_eq!(not_listening(0), Reply::Starting);
        assert_eq!(not_listening(STARTUP_GRACE_MS - 1), Reply::Starting);
        assert_eq!(not_listening(STARTUP_GRACE_MS), Reply::Unanswered);
    }
}
