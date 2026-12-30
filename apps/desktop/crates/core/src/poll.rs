//! Task 01 (continued) — the poll cadence: `mesh status --json` is the supervisor's
//! ONLY fleet-data command, re-issued once per cadence tick (ARCHITECTURE 36/ADR-004
//! d1-2, DESIGN §Footer poll idiom).
//!
//! The cadence is a pure function of the clock it is handed and of how the last poll was
//! answered — never a real `sleep`-driven loop in a unit test. The question itself, over
//! loopback (`node_status.rs`) or as a spawn (`resolve.rs`), is the Tauri shell crate's.

/// How long after an answered declarations read the next one is due (126/ADR-005 §2). ONE loop: the
/// flag rides a poll that was happening anyway rather than a second cadence (36/ADR-004).
pub const DECLARATIONS_EVERY_MS: u64 = 30_000;
/// The same, when the poll has to spawn `aof` for its answer: that read opens every run record on the
/// node, which took over 80 s on a machine with 6,000 of them (167/ADR-011).
pub const DECLARATIONS_EVERY_SPAWNED_MS: u64 = 120_000;

/// How a poll was answered: by the `mesh ui` daemon this app supervises, over loopback, or by an `aof`
/// started for the question (167/ADR-011). The second costs a whole start, so it is asked less often.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum AnsweredBy {
    Loopback,
    Spawn,
}

/// When the next poll happens and whether it asks for declarations — a pure function of what the last
/// one answered. The wait starts when a poll ENDS, so a slow answer can never queue the next one up:
/// on a fixed 3 s interval with 7 s answers, one `aof` process was always running.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Cadence {
    last: Option<AnsweredBy>,
    declarations_due_ms: u64,
    owed: bool,
}

impl Cadence {
    pub fn new(now_ms: u64) -> Self {
        Cadence { last: None, declarations_due_ms: now_ms + DECLARATIONS_EVERY_MS, owed: false }
    }

    /// The one command the poll at `now_ms` issues.
    pub fn command(&self, now_ms: u64) -> FleetDataCommand {
        if now_ms >= self.declarations_due_ms {
            FleetDataCommand::mesh_status_json_with_declarations()
        } else {
            FleetDataCommand::mesh_status_json()
        }
    }

    /// Record how `command` came back. A daemon still reading its records leaves the declarations out;
    /// they stay due and the next poll comes soon to collect them.
    pub fn settle(&mut self, command: &FleetDataCommand, by: AnsweredBy, answered: bool, declarations: bool, now_ms: u64) {
        if answered {
            self.last = Some(by);
        }
        self.owed = false;
        if !command.carries_declarations() {
            return;
        }
        match by {
            AnsweredBy::Loopback if declarations => self.declarations_due_ms = now_ms + DECLARATIONS_EVERY_MS,
            AnsweredBy::Loopback => self.owed = true,
            AnsweredBy::Spawn => self.declarations_due_ms = now_ms + DECLARATIONS_EVERY_SPAWNED_MS,
        }
    }

    /// How long to wait before the next poll. Nobody reads a hidden window; the tray and the guard do.
    pub fn wait_ms(&self, window_visible: bool) -> u64 {
        match (self.last, window_visible) {
            (None, _) => 3_000,
            (Some(AnsweredBy::Loopback), _) if self.owed => 3_000,
            (Some(AnsweredBy::Loopback), true) => 3_000,
            (Some(AnsweredBy::Loopback), false) => 15_000,
            (Some(AnsweredBy::Spawn), true) => 15_000,
            (Some(AnsweredBy::Spawn), false) => 30_000,
        }
    }
}

/// A single fleet-data command issuance, as observed by a fake spawner — the
/// object under test for "the poll's ONLY fleet-data command is mesh status --json".
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct FleetDataCommand {
    pub argv: Vec<String>,
}

impl FleetDataCommand {
    pub fn mesh_status_json() -> Self {
        FleetDataCommand { argv: vec!["mesh".to_string(), "status".to_string(), "--json".to_string()] }
    }

    /// The SAME command with one flag added — never a second data-bearing verb, which
    /// is what keeps `acd-desktop-single-data-path` satisfied without an edit
    /// (126/ADR-005 §1).
    pub fn mesh_status_json_with_declarations() -> Self {
        let mut cmd = FleetDataCommand::mesh_status_json();
        cmd.argv.push("--declarations".to_string());
        cmd
    }

    /// Whether this issuance carried the declarations flag.
    pub fn carries_declarations(&self) -> bool {
        self.argv.iter().any(|arg| arg == "--declarations")
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn argv(command: &FleetDataCommand) -> Vec<&str> {
        command.argv.iter().map(String::as_str).collect()
    }

    // Drive a cadence for `span_ms`, each poll taking `cost_ms`, and answer when each one began and
    // whether it asked for declarations.
    fn drive(by: AnsweredBy, visible: bool, cost_ms: u64, span_ms: u64) -> Vec<(u64, bool)> {
        let mut cadence = Cadence::new(0);
        let mut now = 0;
        let mut polls = Vec::new();
        while now < span_ms {
            let command = cadence.command(now);
            assert_eq!(command.argv[..3], ["mesh", "status", "--json"], "every poll is the one fleet-data command");
            polls.push((now, command.carries_declarations()));
            now += cost_ms;
            cadence.settle(&command, by, true, command.carries_declarations(), now);
            now += cadence.wait_ms(visible);
        }
        polls
    }

    #[test]
    fn the_flagged_poll_adds_one_flag_to_the_same_command_never_a_second_verb() {
        assert_eq!(argv(&FleetDataCommand::mesh_status_json()), ["mesh", "status", "--json"]);
        let flagged = FleetDataCommand::mesh_status_json_with_declarations();
        assert!(flagged.carries_declarations());
        assert_eq!(argv(&flagged), ["mesh", "status", "--json", "--declarations"]);
    }

    #[test]
    fn a_visible_window_is_refreshed_every_three_seconds_and_a_hidden_one_every_fifteen() {
        assert_eq!(drive(AnsweredBy::Loopback, true, 0, 60_000).len(), 20);
        assert_eq!(drive(AnsweredBy::Loopback, false, 0, 60_000).len(), 4);
    }

    #[test]
    fn declarations_ride_a_poll_every_thirty_seconds_and_never_the_first() {
        let flagged: Vec<u64> = drive(AnsweredBy::Loopback, true, 0, 100_000).into_iter().filter(|poll| poll.1).map(|poll| poll.0).collect();
        assert_eq!(flagged, [30_000, 60_000, 90_000]);
    }

    #[test]
    fn a_spawned_answer_slower_than_the_old_interval_never_runs_back_to_back() {
        let polls = drive(AnsweredBy::Spawn, true, 7_000, 600_000);
        assert!(polls.windows(2).all(|pair| pair[1].0 - pair[0].0 >= 7_000 + 15_000), "15 s between them, measured from the end");
        assert_eq!(polls.iter().filter(|poll| poll.1).count(), 5, "and the costly read is every two minutes");
    }

    #[test]
    fn declarations_the_daemon_is_still_reading_are_collected_soon_even_when_hidden() {
        let mut cadence = Cadence::new(0);
        let asked = cadence.command(30_000);
        assert!(asked.carries_declarations());
        cadence.settle(&asked, AnsweredBy::Loopback, true, false, 32_000);
        assert_eq!(cadence.wait_ms(false), 3_000);
        let again = cadence.command(35_000);
        assert!(again.carries_declarations(), "still due");
        cadence.settle(&again, AnsweredBy::Loopback, true, true, 35_000);
        assert_eq!(cadence.wait_ms(false), 15_000);
        assert!(!cadence.command(64_999).carries_declarations());
        assert!(cadence.command(65_000).carries_declarations());
    }

    #[test]
    fn until_something_answers_the_poll_stays_quick() {
        let mut cadence = Cadence::new(0);
        cadence.settle(&cadence.command(0), AnsweredBy::Spawn, false, false, 0);
        assert_eq!(cadence.wait_ms(false), 3_000);
    }
}
