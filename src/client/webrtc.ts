import {
  localVideo, remoteVideo,
  btnMute, btnCamera, btnHangup
} from './ui';
import { showSetup, updateStatus } from './ui';
import { listDevices, previewSelectedDevices } from './media';

let localStream: MediaStream;
let remoteDescriptionSet = false;
let hasSentOffer = false;
let micEnabled = true;
let camEnabled = true;
const senderId = crypto.randomUUID();
const pendingCandidates: RTCIceCandidateInit[] = [];

export const pc = new RTCPeerConnection({
  iceServers: [{ urls: 'stun:stun.l.google.com:19302' }]
});

const ws = new WebSocket(`${location.protocol === "https:" ? "wss" : "ws"}://${location.host}`);

export const initWebRTC = async (stream: MediaStream) => {
  localStream = stream;
  localStream.getTracks().forEach(track => pc.addTrack(track, localStream));
  localVideo.srcObject = localStream;
  updateStatus("📷 Media ready, waiting for peer...", "status-waiting");
  send({ type: 'join' });

  btnMute.onclick = () => {
    micEnabled = !micEnabled;
    localStream.getAudioTracks().forEach(t => t.enabled = micEnabled);
    btnMute.textContent = micEnabled ? "🎙️ Mute" : "🔇 Unmute";
  };

  btnCamera.onclick = () => {
    camEnabled = !camEnabled;
    localStream.getVideoTracks().forEach(t => t.enabled = camEnabled);
    btnCamera.textContent = camEnabled ? "📷 Hide Camera" : "📸 Show Camera";
  };

  btnHangup.onclick = async () => {
    localStream.getTracks().forEach(t => t.stop());
    pc.close();

    remoteVideo.srcObject = null;
    localVideo.srcObject = null;

    micEnabled = true;
    camEnabled = true;
    btnMute.textContent = "🎙️ Mute";
    btnCamera.textContent = "📷 Hide Camera";

    // Reset signaling state
    remoteDescriptionSet = false;
    hasSentOffer = false;

    updateStatus("🔴 Call ended", "status-error");
    showSetup();

    await listDevices();
    await previewSelectedDevices();
  };
};

pc.ontrack = (e) => {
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
  updateStatus("📡 Signaling connected", "status-waiting");
};

ws.onmessage = async (event) => {
  let data = event.data;
  if (data instanceof Blob) data = await data.text();
  const msg = JSON.parse(data);
  if (!msg || msg.senderId === senderId) return;

  if (msg.type === 'join' && !hasSentOffer) {
    hasSentOffer = true;
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    send({ type: 'offer', sdp: offer.sdp });
  } else if (msg.type === 'offer') {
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
    await pc.setRemoteDescription(new RTCSessionDescription({ type: 'answer', sdp: msg.sdp }));
    remoteDescriptionSet = true;

    for (const c of pendingCandidates) {
      await pc.addIceCandidate(new RTCIceCandidate(c));
    }
    pendingCandidates.length = 0;

  } else if (msg.type === 'candidate') {
    if (remoteDescriptionSet) {
      await pc.addIceCandidate(new RTCIceCandidate(msg.candidate));
    } else {
      pendingCandidates.push(msg.candidate);
    }
  }
};

const send = (msg: any) => {
  ws.send(JSON.stringify({ ...msg, senderId }));
};
