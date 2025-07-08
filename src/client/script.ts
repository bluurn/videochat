const senderId = crypto.randomUUID();
const ws = new WebSocket(`${location.protocol === "https:" ? "wss" : "ws"}://${location.host}`);

const pc = new RTCPeerConnection({
  iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
});

const localVideo = document.getElementById('localVideo') as HTMLVideoElement;
const remoteVideo = document.getElementById('remoteVideo') as HTMLVideoElement;
const statusEl = document.getElementById("status")!;
const micSelect = document.getElementById("micSelect") as HTMLSelectElement;
const camSelect = document.getElementById("camSelect") as HTMLSelectElement;
const btnStart = document.getElementById("btnStart") as HTMLButtonElement;

let localStream: MediaStream;
let previewStream: MediaStream;
let remoteDescriptionSet = false;
let hasSentOffer = false;
let micEnabled = true;
let camEnabled = true;
const pendingCandidates: RTCIceCandidateInit[] = [];

const updateStatus = (text: string, statusClass: string = "status-waiting") => {
  statusEl.textContent = text;
  statusEl.className = statusClass;
};

const send = (msg: any) => {
  ws.send(JSON.stringify({ ...msg, senderId }));
};

const listDevices = async () => {
  const devices = await navigator.mediaDevices.enumerateDevices();
  const savedMicId = localStorage.getItem("preferredMic");
  const savedCamId = localStorage.getItem("preferredCam");

  micSelect.innerHTML = "";
  camSelect.innerHTML = "";

  devices.forEach((device) => {
    const option = document.createElement("option");
    option.value = device.deviceId;
    option.textContent = device.label || device.kind;

    if (device.kind === "audioinput") {
      micSelect.appendChild(option);
      if (device.deviceId === savedMicId) option.selected = true;
    }

    if (device.kind === "videoinput") {
      camSelect.appendChild(option);
      if (device.deviceId === savedCamId) option.selected = true;
    }
  });
};

const previewSelectedDevices = async () => {
  const audioId = micSelect.value;
  const videoId = camSelect.value;

  if (previewStream) {
    previewStream.getTracks().forEach((t) => t.stop());
  }

  previewStream = await navigator.mediaDevices.getUserMedia({
    audio: { deviceId: audioId ? { exact: audioId } : undefined },
    video: { deviceId: videoId ? { exact: videoId } : undefined }
  });

  localVideo.srcObject = previewStream;
};

micSelect.onchange = () => {
  localStorage.setItem("preferredMic", micSelect.value);
  previewSelectedDevices();
};

camSelect.onchange = () => {
  localStorage.setItem("preferredCam", camSelect.value);
  previewSelectedDevices();
};

btnStart.onclick = async () => {
  btnStart.disabled = true;
  if (previewStream) previewStream.getTracks().forEach(t => t.stop());

  const audioId = micSelect.value;
  const videoId = camSelect.value;

  localStream = await navigator.mediaDevices.getUserMedia({
    audio: { deviceId: audioId ? { exact: audioId } : undefined },
    video: { deviceId: videoId ? { exact: videoId } : undefined }
  });

  localVideo.srcObject = localStream;
  localStream.getTracks().forEach(track => pc.addTrack(track, localStream));
  console.log("🎥 Local stream ready");
  updateStatus("📷 Media ready, waiting for peer...", "status-waiting");

  send({ type: 'join' });

  const btnMute = document.getElementById("btnMute") as HTMLButtonElement;
  const btnCamera = document.getElementById("btnCamera") as HTMLButtonElement;
  const btnHangup = document.getElementById("btnHangup") as HTMLButtonElement;

  btnMute.onclick = () => {
    micEnabled = !micEnabled;
    localStream.getAudioTracks().forEach(track => track.enabled = micEnabled);
    btnMute.textContent = micEnabled ? "🎙️ Mute" : "🔇 Unmute";
  };

  btnCamera.onclick = () => {
    camEnabled = !camEnabled;
    localStream.getVideoTracks().forEach(track => track.enabled = camEnabled);
    btnCamera.textContent = camEnabled ? "📷 Hide Camera" : "📸 Show Camera";
  };

  btnHangup.onclick = () => {
    localStream.getTracks().forEach(track => track.stop());
    pc.close();
    updateStatus("🔴 Call ended", "status-error");
    alert("Call ended.");
    location.reload();
  };
};

pc.ontrack = (e) => {
  console.log("✅ ontrack fired");
  remoteVideo.srcObject = e.streams[0];
  updateStatus("✅ Connected!", "status-ok");
};

pc.onicecandidate = (e) => {
  if (e.candidate) {
    setTimeout(() => {
      send({ type: 'candidate', candidate: e.candidate });
    }, 50);
  }
};

ws.onopen = () => {
  console.log("✅ WebSocket connected");
  updateStatus("📡 Signaling connected", "status-waiting");
};

ws.onmessage = async (event) => {
  let data = event.data;
  if (data instanceof Blob) data = await data.text();
  const msg = JSON.parse(data);
  if (!msg || msg.senderId === senderId) return;

  console.log("📩 WebSocket message:", msg);

  if (msg.type === 'join') {
    if (!hasSentOffer) {
      console.log("🚀 I am the initiator");
      hasSentOffer = true;
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      send({ type: 'offer', sdp: offer.sdp });
    }
  } else if (msg.type === 'offer') {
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

  } else if (msg.type === 'answer') {
    console.log("📥 Got answer");
    await pc.setRemoteDescription(new RTCSessionDescription({ type: 'answer', sdp: msg.sdp }));
    remoteDescriptionSet = true;

    for (const c of pendingCandidates) {
      await pc.addIceCandidate(new RTCIceCandidate(c));
    }
    pendingCandidates.length = 0;

  } else if (msg.type === 'candidate') {
    console.log("📥 Got ICE candidate");
    if (remoteDescriptionSet) {
      await pc.addIceCandidate(new RTCIceCandidate(msg.candidate));
    } else {
      pendingCandidates.push(msg.candidate);
    }
  }
};

navigator.mediaDevices.getUserMedia({ audio: true, video: true }).then((temp) => {
  temp.getTracks().forEach(t => t.stop());
  listDevices().then(previewSelectedDevices);
});

navigator.mediaDevices.addEventListener("devicechange", () => {
  console.log("🔁 Devices changed. Updating list...");
  listDevices().then(previewSelectedDevices);
});
