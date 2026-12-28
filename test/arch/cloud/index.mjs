// The architecture checks of `aof cloud`. A new one is one import and one spread here.
import { archTests as poolIsDeclaredTests } from "./acd-cloud-pool-is-declared.test.mjs";
import { archTests as configIsMachineOnlyTests } from "./acd-cloud-config-is-machine-only.test.mjs";
import { archTests as destroysAfterPushTests } from "./acd-cloud-destroys-after-push.test.mjs";
import { archTests as secretsStayInMemoryTests } from "./acd-cloud-secrets-stay-in-memory.test.mjs";
import { archTests as savesLeaveTheLoopAloneTests } from "./acd-cloud-saves-leave-the-loop-alone.test.mjs";
import { archTests as claudeRouteHoldsNoSecretTests } from "./acd-cloud-claude-route-holds-no-secret.test.mjs";

export const tests = [
  ...poolIsDeclaredTests,
  ...configIsMachineOnlyTests,
  ...destroysAfterPushTests,
  ...secretsStayInMemoryTests,
  ...savesLeaveTheLoopAloneTests,
  ...claudeRouteHoldsNoSecretTests,
];
