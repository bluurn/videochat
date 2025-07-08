const senderId = crypto.randomUUID();
const ws = new WebSocket(`${location.protocol === "https:" ? "wss" : "ws"}://${location.host}`);
const pc = new RTCPeerConnection({
  iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
});

const localVideo = document.getElementById('localVideo') as HTMLVideoElement;
const remoteVideo = document.getElementById('remoteVideo') as HTMLVideoElement;

let isInitiator = false;
let localStream: MediaStream;
let remoteDescriptionSet = false;
const pendingCandidates: RTCIceCandidateInit[] = [];

const send = (msg: any) => {
  ws.send(JSON.stringify({ ...msg, senderId }));
};

// 🎥 Get user media
navigator.mediaDevices.getUserMedia({ video: true, audio: true }).then((stream) => {
  localStream = stream;
  localVideo.srcObject = stream;
  stream.getTracks().forEach(track => pc.addTrack(track, stream));
  console.log("🎥 Local stream ready");

  // slight delay to avoid race
  setTimeout(() => {
    send({ type: 'ready' });
  }, Math.random() * 100);
});

pc.ontrack = (e) => {
  console.log("✅ ontrack fired");
  remoteVideo.srcObject = e.streams[0];
};

pc.onicecandidate = (e) => {
  if (e.candidate) send({ type: 'candidate', candidate: e.candidate });
};

ws.onopen = () => {
  console.log("✅ WebSocket connected");
};

ws.onmessage = async (event) => {
  let data = event.data;
  if (data instanceof Blob) data = await data.text();
  const msg = JSON.parse(data);
  if (msg.senderId === senderId) return;

  console.log("📩 WebSocket message:", msg.type);

  if (msg.type === 'ready') {
    if (!isInitiator) {
      isInitiator = true;
      console.log("🚀 I am initiator");
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      send({ type: 'offer', sdp: offer.sdp });
    }
  }

  else if (msg.type === 'offer') {
    console.log("📥 Got offer");
    await pc.setRemoteDescription(new RTCSessionDescription({ type: 'offer', sdp: msg.sdp }));
    remoteDescriptionSet = true;

    const answer = await pc.createAnswer();
    await pc.setLocalDescription(answer);
    send({ type: 'answer', sdp: answer.sdp });

    for (const c of pendingCandidates) {
      await pc.addIceCandidate(new RTCIceCandidate(c));
    }
    pendingCandidates.length = 0;
  }

  else if (msg.type === 'answer') {
    console.log("📥 Got answer");
    await pc.setRemoteDescription(new RTCSessionDescription({ type: 'answer', sdp: msg.sdp }));
    remoteDescriptionSet = true;

    for (const c of pendingCandidates) {
      await pc.addIceCandidate(new RTCIceCandidate(c));
    }
    pendingCandidates.length = 0;
  }

  else if (msg.type === 'candidate') {
    console.log("📥 Got ICE candidate");
    if (remoteDescriptionSet) {
      await pc.addIceCandidate(new RTCIceCandidate(msg.candidate));
    } else {
      pendingCandidates.push(msg.candidate);
    }
  }
};
