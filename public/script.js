// src/client/script.ts
var senderId = crypto.randomUUID();
var ws = new WebSocket(`${location.protocol === "https:" ? "wss" : "ws"}://${location.host}`);
var pc = new RTCPeerConnection({
  iceServers: [{ urls: "stun:stun.l.google.com:19302" }]
});
var localVideo = document.getElementById("localVideo");
var remoteVideo = document.getElementById("remoteVideo");
var localStream;
var remoteDescriptionSet = false;
var hasSentOffer = false;
var pendingCandidates = [];
var send = (msg) => {
  ws.send(JSON.stringify({ ...msg, senderId }));
};
navigator.mediaDevices.getUserMedia({ video: true, audio: true }).then((stream) => {
  localStream = stream;
  localVideo.srcObject = stream;
  stream.getTracks().forEach((track) => pc.addTrack(track, stream));
  console.log("\uD83C\uDFA5 Local stream ready");
  send({ type: "join" });
});
pc.ontrack = (e) => {
  console.log("✅ ontrack fired");
  remoteVideo.srcObject = e.streams[0];
};
pc.onicecandidate = (e) => {
  if (e.candidate) {
    setTimeout(() => {
      send({ type: "candidate", candidate: e.candidate });
    }, 50);
  }
};
ws.onopen = () => {
  console.log("✅ WebSocket connected");
};
ws.onmessage = async (event) => {
  let data = event.data;
  if (data instanceof Blob)
    data = await data.text();
  const msg = JSON.parse(data);
  if (!msg || msg.senderId === senderId)
    return;
  console.log("\uD83D\uDCE9 WebSocket message:", msg);
  if (msg.type === "join") {
    if (!hasSentOffer) {
      console.log("\uD83D\uDE80 I am the initiator");
      hasSentOffer = true;
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      send({ type: "offer", sdp: offer.sdp });
    }
  } else if (msg.type === "offer") {
    console.log("\uD83D\uDCE5 Got offer");
    await pc.setRemoteDescription(new RTCSessionDescription({ type: "offer", sdp: msg.sdp }));
    remoteDescriptionSet = true;
    const answer = await pc.createAnswer();
    await pc.setLocalDescription(answer);
    send({ type: "answer", sdp: answer.sdp });
    for (const c of pendingCandidates) {
      await pc.addIceCandidate(new RTCIceCandidate(c));
    }
    pendingCandidates.length = 0;
  } else if (msg.type === "answer") {
    console.log("\uD83D\uDCE5 Got answer");
    await pc.setRemoteDescription(new RTCSessionDescription({ type: "answer", sdp: msg.sdp }));
    remoteDescriptionSet = true;
    for (const c of pendingCandidates) {
      await pc.addIceCandidate(new RTCIceCandidate(c));
    }
    pendingCandidates.length = 0;
  } else if (msg.type === "candidate") {
    console.log("\uD83D\uDCE5 Got ICE candidate");
    if (remoteDescriptionSet) {
      await pc.addIceCandidate(new RTCIceCandidate(msg.candidate));
    } else {
      pendingCandidates.push(msg.candidate);
    }
  }
};
