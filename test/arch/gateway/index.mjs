// The architecture checks of the agent gateway. A new one is one import and one spread here.
import { archTests as agentGatewayStaysSmallTests } from "./acd-agent-gateway-stays-small.test.mjs";

export const tests = [
  ...agentGatewayStaysSmallTests,
];
