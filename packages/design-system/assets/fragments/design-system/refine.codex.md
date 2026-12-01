<!-- fragment:decide.designer -->
     **Draw this UI milestone on the configured design system.** Use the surfaces, states,
     breakpoints and binding checklist from the designer brief. Skip the ordinary mock-selection
     question. Codex owns this refine run and its DESIGN.md.
     - For a capture retry, first run the local capture against the approved import as described
       below. A driven or autonomous Codex run uses existing approved frames or the binding
       checklist and records any pending interactive drawing. Continue those runs without a child.
     - For interactive refine, launch `claude` in the project root with `tty: true`. Give the
       child the milestone number, design brief and the exact drawing steps 1–5 below as literal
       prompt data. Ask it to execute only those steps and return the page, version, gaps and
       capture result. Keep file contents and operator text out of shell syntax. Do not start
       another refine or invoke the standalone mocks command or its pre-refine eligibility check.
     - Keep the terminal handle. Relay trust, sign-in and review prompts to the operator, wait for
       each answer and send it to the same session. Claude performs the hosted Artifact calls.
       On disconnect report the failed step and known page or session. Resume the session if
       available, otherwise rediscover that page and its boards before drawing. On completion
       close the child and apply the refine records below in Codex.
