// src/client/ui.ts
var localVideo = document.getElementById("localVideo");
var remoteVideo = document.getElementById("remoteVideo");
var micSelect = document.getElementById("micSelect");
var camSelect = document.getElementById("camSelect");
var btnStart = document.getElementById("btnStart");
var btnMute = document.getElementById("btnMute");
var btnCamera = document.getElementById("btnCamera");
var btnHangup = document.getElementById("btnHangup");
var statusEl = document.getElementById("status");
var updateStatus = (text, statusClass = "status-waiting") => {
  statusEl.textContent = text;
  statusEl.className = statusClass;
};

// src/client/media.ts
var previewStream;
var listDevices = async () => {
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
      if (device.deviceId === savedMicId)
        option.selected = true;
    }
    if (device.kind === "videoinput") {
      camSelect.appendChild(option);
      if (device.deviceId === savedCamId)
        option.selected = true;
    }
  });
};
var previewSelectedDevices = async () => {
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
var stopPreview = () => {
  if (previewStream)
    previewStream.getTracks().forEach((t) => t.stop());
};

// src/client/webrtc.ts
var localStream;
var remoteDescriptionSet = false;
var hasSentOffer = false;
var micEnabled = true;
var camEnabled = true;
var senderId = crypto.randomUUID();
var pendingCandidates = [];
var pc = new RTCPeerConnection({
  iceServers: [{ urls: "stun:stun.l.google.com:19302" }]
});
var ws = new WebSocket(`${location.protocol === "https:" ? "wss" : "ws"}://${location.host}`);
var initWebRTC = async (stream) => {
  localStream = stream;
  localStream.getTracks().forEach((track) => pc.addTrack(track, localStream));
  localVideo.srcObject = localStream;
  updateStatus("\uD83D\uDCF7 Media ready, waiting for peer...", "status-waiting");
  send({ type: "join" });
  btnMute.onclick = () => {
    micEnabled = !micEnabled;
    localStream.getAudioTracks().forEach((t) => t.enabled = micEnabled);
    btnMute.textContent = micEnabled ? "\uD83C\uDF99️ Mute" : "\uD83D\uDD07 Unmute";
  };
  btnCamera.onclick = () => {
    camEnabled = !camEnabled;
    localStream.getVideoTracks().forEach((t) => t.enabled = camEnabled);
    btnCamera.textContent = camEnabled ? "\uD83D\uDCF7 Hide Camera" : "\uD83D\uDCF8 Show Camera";
  };
  btnHangup.onclick = () => {
    localStream.getTracks().forEach((t) => t.stop());
    pc.close();
    updateStatus("\uD83D\uDD34 Call ended", "status-error");
    location.reload();
  };
};
pc.ontrack = (e) => {
  remoteVideo.srcObject = e.streams[0];
  updateStatus("✅ Connected!", "status-ok");
};
pc.onicecandidate = (e) => {
  if (e.candidate) {
    setTimeout(() => {
      send({ type: "candidate", candidate: e.candidate });
    }, 50);
  }
};
ws.onopen = () => {
  updateStatus("\uD83D\uDCE1 Signaling connected", "status-waiting");
};
ws.onmessage = async (event) => {
  let data = event.data;
  if (data instanceof Blob)
    data = await data.text();
  const msg = JSON.parse(data);
  if (!msg || msg.senderId === senderId)
    return;
  if (msg.type === "join" && !hasSentOffer) {
    hasSentOffer = true;
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    send({ type: "offer", sdp: offer.sdp });
  } else if (msg.type === "offer") {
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
    await pc.setRemoteDescription(new RTCSessionDescription({ type: "answer", sdp: msg.sdp }));
    remoteDescriptionSet = true;
    for (const c of pendingCandidates) {
      await pc.addIceCandidate(new RTCIceCandidate(c));
    }
    pendingCandidates.length = 0;
  } else if (msg.type === "candidate") {
    if (remoteDescriptionSet) {
      await pc.addIceCandidate(new RTCIceCandidate(msg.candidate));
    } else {
      pendingCandidates.push(msg.candidate);
    }
  }
};
var send = (msg) => {
  ws.send(JSON.stringify({ ...msg, senderId }));
};

// src/client/main.ts
btnStart.onclick = async () => {
  btnStart.disabled = true;
  stopPreview();
  const audioId = micSelect.value;
  const videoId = camSelect.value;
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { deviceId: { exact: audioId } },
    video: { deviceId: { exact: videoId } }
  });
  await initWebRTC(stream);
};
navigator.mediaDevices.getUserMedia({ audio: true, video: true }).then((temp) => {
  temp.getTracks().forEach((t) => t.stop());
  listDevices().then(previewSelectedDevices);
});
navigator.mediaDevices.addEventListener("devicechange", () => {
  listDevices().then(previewSelectedDevices);
});
