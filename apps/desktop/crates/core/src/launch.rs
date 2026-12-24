//! How the app was started, and so whether its window opens.
//!
//! Login starts the app with [`LOGIN_START_FLAG`], and it goes straight to the tray (the menu bar on
//! macOS). Every other start opens the window. On macOS `aof app run` starts the app through the same
//! LaunchAgent as login does, flag included, so it leaves [`SHOW_WINDOW_MARKER`] beside the app first;
//! the shell takes the marker away as it reads it, so one `run` opens one window.
//!
//! `packages/mesh/src/commands/desktop-layout.mjs` spells both names for the CLI that writes them.

/// The argument the login entry starts the app with.
pub const LOGIN_START_FLAG: &str = "--at-login";

/// The file `aof app run` leaves in the install directory to ask for the window.
pub const SHOW_WINDOW_MARKER: &str = ".show-window-on-start";

/// Whether the window opens at start, from the process's arguments and whether the marker was there.
pub fn opens_window<S: AsRef<str>>(args: impl IntoIterator<Item = S>, asked_for: bool) -> bool {
    asked_for || !args.into_iter().any(|arg| arg.as_ref() == LOGIN_START_FLAG)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_login_start_goes_straight_to_the_tray() {
        assert!(!opens_window(["aof-mesh-desktop.exe", "--at-login"], false));
    }

    #[test]
    fn every_other_start_opens_the_window() {
        assert!(opens_window(["aof-mesh-desktop.exe"], false));
        assert!(opens_window(["aof-mesh-desktop.exe", "--at-login-not"], false));
    }

    #[test]
    fn a_run_through_the_login_entry_opens_the_window() {
        assert!(opens_window(["AOF Desktop", "--at-login"], true));
    }
}
