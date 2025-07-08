import {
  micSelect, camSelect, btnStart
} from './ui';
import {
  listDevices,
  previewSelectedDevices,
  stopPreview
} from './media';
import { initWebRTC } from './webrtc';
import { showCall, showSetup } from './ui';
import { initTheme } from "./theme";
initTheme();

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
  showCall();
};

micSelect.onchange = () => {
  localStorage.setItem("preferredMic", micSelect.value);
  previewSelectedDevices();
};

camSelect.onchange = () => {
  localStorage.setItem("preferredCam", camSelect.value);
  previewSelectedDevices();
};

navigator.mediaDevices.getUserMedia({ audio: true, video: true }).then((temp) => {
  temp.getTracks().forEach(t => t.stop());
  listDevices().then(previewSelectedDevices);
});

navigator.mediaDevices.addEventListener("devicechange", () => {
  listDevices().then(previewSelectedDevices);
});
