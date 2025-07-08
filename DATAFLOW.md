# WebRTC Video Chat – Data Flow Overview

This document describes the full data flow of a peer-to-peer video chat app using WebRTC, WebSockets, and STUN.

## ✅ High-Level Sequence

```mermaid
sequenceDiagram
    participant A as Peer A (Tab 1)
    participant B as Peer B (Tab 2)
    participant WS as WebSocket Server
    participant STUN as STUN Server

    A->>WS: WebSocket Connect
    B->>WS: WebSocket Connect

    A->>A: getUserMedia()
    B->>B: getUserMedia()

    A->>WS: send { type: "join" }
    B->>WS: send { type: "join" }

    WS-->>A: broadcast { join from B }
    WS-->>B: broadcast { join from A }

    A->>STUN: Request public IP (ICE)
    B->>STUN: Request public IP (ICE)

    A->>WS: send { offer }
    WS-->>B: forward { offer }

    B->>B: setRemoteDescription(offer)
    B->>B: createAnswer()
    B->>WS: send { answer }
    WS-->>A: forward { answer }

    A->>A: setRemoteDescription(answer)

    A->>WS: send ICE candidates
    B->>WS: send ICE candidates
    WS-->>A: forward ICE candidates
    WS-->>B: forward ICE candidates

    A->>B: 📤 Stream Media
    B->>A: 📥 Stream Media
```

---

## 🧠 Component Responsibilities

| Component         | Role                                                       |
|------------------|------------------------------------------------------------|
| **Peer (Browser)** | Captures media, creates offer/answer, handles ICE         |
| **WebSocket Server** | Transfers signaling data (`join`, `offer`, `answer`, `candidates`) |
| **STUN Server**     | Tells each peer its public IP + port for NAT traversal   |
| **WebRTC API**      | Manages P2P connection once negotiation is complete      |

---

## 📋 Detailed Flow Explanation

1. Both tabs open → connect to the **WebSocket signaling server**
2. Each peer runs `getUserMedia()` to access the camera/mic
3. Each sends a `join` message
4. One peer (first to react) becomes the **initiator** and creates an **offer**
5. Offer is sent via WebSocket to the second peer
6. Second peer replies with an **answer**
7. Both peers exchange **ICE candidates** (discovered via STUN)
8. Once both have remote descriptions and ICE candidates → WebRTC creates a **direct media connection**
9. Media starts flowing **peer-to-peer**, without the server involved in the video stream

---

## 🛰 Technologies in Play

```mermaid
graph TD
    User1[👤 Browser A] -->|WebSocket| WS[🖧 Signaling Server]
    User2[👤 Browser B] -->|WebSocket| WS
    User1 -->|STUN| S1[(STUN Server)]
    User2 -->|STUN| S1
    User1 <--> User2
    classDef peer fill:#c4f0ff;
    classDef server fill:#ffd6a5;
    class User1,User2 peer;
    class WS,S1 server;
```
