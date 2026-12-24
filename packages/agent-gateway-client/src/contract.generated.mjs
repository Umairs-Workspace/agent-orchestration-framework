// Generated from proto/agent_gateway.proto by generate-contract.mjs. Do not edit.
export default {
 "nested": {
  "agentgateway": {
   "nested": {
    "v1": {
     "nested": {
      "AgentGateway": {
       "methods": {
        "GetInfo": {
         "requestType": "GetInfoRequest",
         "responseType": "GetInfoResponse"
        },
        "InspectRuntime": {
         "requestType": "InspectRuntimeRequest",
         "responseType": "InspectRuntimeResponse"
        },
        "CanResume": {
         "requestType": "CanResumeRequest",
         "responseType": "CanResumeResponse"
        },
        "RunSession": {
         "requestType": "ClientMessage",
         "requestStream": true,
         "responseType": "SessionEvent",
         "responseStream": true
        }
       }
      },
      "GetInfoRequest": {
       "fields": {}
      },
      "GetInfoResponse": {
       "fields": {
        "contractMajor": {
         "type": "uint32",
         "id": 1
        },
        "contractMinor": {
         "type": "uint32",
         "id": 2
        },
        "build": {
         "type": "string",
         "id": 3
        },
        "runtimes": {
         "rule": "repeated",
         "type": "RuntimeInfo",
         "id": 4
        }
       }
      },
      "RuntimeInfo": {
       "fields": {
        "runtime": {
         "type": "string",
         "id": 1
        },
        "capabilitiesJson": {
         "type": "string",
         "id": 2
        }
       }
      },
      "InspectRuntimeRequest": {
       "fields": {
        "runtime": {
         "type": "string",
         "id": 1
        },
        "cwd": {
         "type": "string",
         "id": 2
        },
        "env": {
         "keyType": "string",
         "type": "string",
         "id": 3
        },
        "runtimeOptionsJson": {
         "type": "string",
         "id": 4
        }
       }
      },
      "InspectRuntimeResponse": {
       "fields": {
        "capabilitiesJson": {
         "type": "string",
         "id": 1
        }
       }
      },
      "CanResumeRequest": {
       "fields": {
        "runtime": {
         "type": "string",
         "id": 1
        },
        "sessionId": {
         "type": "string",
         "id": 2
        },
        "cwd": {
         "type": "string",
         "id": 3
        },
        "env": {
         "keyType": "string",
         "type": "string",
         "id": 4
        },
        "runtimeOptionsJson": {
         "type": "string",
         "id": 5
        }
       }
      },
      "CanResumeResponse": {
       "fields": {
        "resumable": {
         "type": "bool",
         "id": 1
        }
       }
      },
      "ClientMessage": {
       "oneofs": {
        "message": {
         "oneof": [
          "start",
          "ack",
          "input",
          "cancel",
          "terminate"
         ]
        }
       },
       "fields": {
        "start": {
         "type": "StartSession",
         "id": 1
        },
        "ack": {
         "type": "Ack",
         "id": 2
        },
        "input": {
         "type": "Input",
         "id": 3
        },
        "cancel": {
         "type": "Cancel",
         "id": 4
        },
        "terminate": {
         "type": "Terminate",
         "id": 5
        }
       }
      },
      "StartSession": {
       "oneofs": {
        "_prompt": {
         "oneof": [
          "prompt"
         ]
        },
        "_model": {
         "oneof": [
          "model"
         ]
        },
        "_effort": {
         "oneof": [
          "effort"
         ]
        },
        "_advisorModel": {
         "oneof": [
          "advisorModel"
         ]
        },
        "_resumeSessionId": {
         "oneof": [
          "resumeSessionId"
         ]
        },
        "_commandDelayMs": {
         "oneof": [
          "commandDelayMs"
         ]
        }
       },
       "fields": {
        "runtime": {
         "type": "string",
         "id": 1
        },
        "cwd": {
         "type": "string",
         "id": 2
        },
        "prompt": {
         "type": "string",
         "id": 3,
         "options": {
          "proto3_optional": true
         }
        },
        "env": {
         "keyType": "string",
         "type": "string",
         "id": 4
        },
        "model": {
         "type": "string",
         "id": 5,
         "options": {
          "proto3_optional": true
         }
        },
        "effort": {
         "type": "string",
         "id": 6,
         "options": {
          "proto3_optional": true
         }
        },
        "advisorModel": {
         "type": "string",
         "id": 7,
         "options": {
          "proto3_optional": true
         }
        },
        "resumeSessionId": {
         "type": "string",
         "id": 8,
         "options": {
          "proto3_optional": true
         }
        },
        "autonomous": {
         "type": "bool",
         "id": 9
        },
        "commandDelayMs": {
         "type": "uint32",
         "id": 10,
         "options": {
          "proto3_optional": true
         }
        },
        "deadlines": {
         "type": "Deadlines",
         "id": 11
        },
        "reportsLiveness": {
         "type": "bool",
         "id": 12
        },
        "label": {
         "type": "string",
         "id": 13
        },
        "runtimeOptionsJson": {
         "type": "string",
         "id": 14
        }
       }
      },
      "Deadlines": {
       "oneofs": {
        "_startToCloseMs": {
         "oneof": [
          "startToCloseMs"
         ]
        },
        "_startupGraceMs": {
         "oneof": [
          "startupGraceMs"
         ]
        },
        "_heartbeatMs": {
         "oneof": [
          "heartbeatMs"
         ]
        },
        "_scheduleToCloseMs": {
         "oneof": [
          "scheduleToCloseMs"
         ]
        },
        "_spentMs": {
         "oneof": [
          "spentMs"
         ]
        }
       },
       "fields": {
        "startToCloseMs": {
         "type": "double",
         "id": 1,
         "options": {
          "proto3_optional": true
         }
        },
        "startupGraceMs": {
         "type": "double",
         "id": 2,
         "options": {
          "proto3_optional": true
         }
        },
        "heartbeatMs": {
         "type": "double",
         "id": 3,
         "options": {
          "proto3_optional": true
         }
        },
        "scheduleToCloseMs": {
         "type": "double",
         "id": 4,
         "options": {
          "proto3_optional": true
         }
        },
        "spentMs": {
         "type": "double",
         "id": 5,
         "options": {
          "proto3_optional": true
         }
        }
       }
      },
      "Ack": {
       "oneofs": {
        "_error": {
         "oneof": [
          "error"
         ]
        },
        "_value": {
         "oneof": [
          "value"
         ]
        }
       },
       "fields": {
        "sequence": {
         "type": "uint64",
         "id": 1
        },
        "error": {
         "type": "string",
         "id": 2,
         "options": {
          "proto3_optional": true
         }
        },
        "value": {
         "type": "string",
         "id": 3,
         "options": {
          "proto3_optional": true
         }
        }
       }
      },
      "Input": {
       "fields": {
        "data": {
         "type": "bytes",
         "id": 1
        }
       }
      },
      "Cancel": {
       "fields": {}
      },
      "Terminate": {
       "fields": {}
      },
      "SessionEvent": {
       "oneofs": {
        "event": {
         "oneof": [
          "started",
          "identified",
          "output",
          "question",
          "turnStarted",
          "activity",
          "usage",
          "waitingForInput",
          "livenessQuery",
          "lifecycle",
          "diagnostic",
          "outputEnded",
          "result"
         ]
        }
       },
       "fields": {
        "sequence": {
         "type": "uint64",
         "id": 1
        },
        "ackRequired": {
         "type": "bool",
         "id": 2
        },
        "started": {
         "type": "Started",
         "id": 3
        },
        "identified": {
         "type": "Identified",
         "id": 4
        },
        "output": {
         "type": "Output",
         "id": 5
        },
        "question": {
         "type": "Question",
         "id": 6
        },
        "turnStarted": {
         "type": "TurnStarted",
         "id": 7
        },
        "activity": {
         "type": "Activity",
         "id": 8
        },
        "usage": {
         "type": "Usage",
         "id": 9
        },
        "waitingForInput": {
         "type": "WaitingForInput",
         "id": 10
        },
        "livenessQuery": {
         "type": "LivenessQuery",
         "id": 11
        },
        "lifecycle": {
         "type": "Lifecycle",
         "id": 12
        },
        "diagnostic": {
         "type": "Diagnostic",
         "id": 13
        },
        "outputEnded": {
         "type": "OutputEnded",
         "id": 14
        },
        "result": {
         "type": "SessionResult",
         "id": 15
        }
       }
      },
      "Started": {
       "oneofs": {
        "_pid": {
         "oneof": [
          "pid"
         ]
        }
       },
       "fields": {
        "pid": {
         "type": "uint32",
         "id": 1,
         "options": {
          "proto3_optional": true
         }
        },
        "acceptsInput": {
         "type": "bool",
         "id": 2
        }
       }
      },
      "Identified": {
       "fields": {
        "sessionId": {
         "type": "string",
         "id": 1
        }
       }
      },
      "Output": {
       "oneofs": {
        "_sessionId": {
         "oneof": [
          "sessionId"
         ]
        }
       },
       "fields": {
        "data": {
         "type": "bytes",
         "id": 1
        },
        "sessionId": {
         "type": "string",
         "id": 2,
         "options": {
          "proto3_optional": true
         }
        }
       }
      },
      "Question": {
       "oneofs": {
        "_token": {
         "oneof": [
          "token"
         ]
        },
        "_nativeJson": {
         "oneof": [
          "nativeJson"
         ]
        }
       },
       "fields": {
        "text": {
         "type": "string",
         "id": 1
        },
        "token": {
         "type": "string",
         "id": 2,
         "options": {
          "proto3_optional": true
         }
        },
        "nativeJson": {
         "type": "string",
         "id": 3,
         "options": {
          "proto3_optional": true
         }
        }
       }
      },
      "TurnStarted": {
       "fields": {
        "nativeJson": {
         "type": "string",
         "id": 1
        }
       }
      },
      "Activity": {
       "fields": {
        "nativeJson": {
         "type": "string",
         "id": 1
        }
       }
      },
      "Usage": {
       "fields": {
        "nativeJson": {
         "type": "string",
         "id": 1
        }
       }
      },
      "WaitingForInput": {
       "fields": {
        "pending": {
         "type": "bool",
         "id": 1
        }
       }
      },
      "LivenessQuery": {
       "fields": {}
      },
      "Lifecycle": {
       "fields": {
        "phase": {
         "type": "string",
         "id": 1
        },
        "detailJson": {
         "type": "string",
         "id": 2
        }
       }
      },
      "Diagnostic": {
       "fields": {
        "code": {
         "type": "string",
         "id": 1
        },
        "message": {
         "type": "string",
         "id": 2
        },
        "contextJson": {
         "type": "string",
         "id": 3
        }
       }
      },
      "OutputEnded": {
       "oneofs": {
        "_sessionId": {
         "oneof": [
          "sessionId"
         ]
        }
       },
       "fields": {
        "sessionId": {
         "type": "string",
         "id": 1,
         "options": {
          "proto3_optional": true
         }
        }
       }
      },
      "SessionResult": {
       "oneofs": {
        "_failureReason": {
         "oneof": [
          "failureReason"
         ]
        },
        "_sessionId": {
         "oneof": [
          "sessionId"
         ]
        },
        "_processStarted": {
         "oneof": [
          "processStarted"
         ]
        }
       },
       "fields": {
        "outcome": {
         "type": "string",
         "id": 1
        },
        "failureReason": {
         "type": "string",
         "id": 2,
         "options": {
          "proto3_optional": true
         }
        },
        "sessionId": {
         "type": "string",
         "id": 3,
         "options": {
          "proto3_optional": true
         }
        },
        "processStarted": {
         "type": "bool",
         "id": 4,
         "options": {
          "proto3_optional": true
         }
        },
        "question": {
         "type": "Question",
         "id": 5
        },
        "detailsJson": {
         "type": "string",
         "id": 6
        }
       }
      }
     }
    }
   }
  }
 }
};
