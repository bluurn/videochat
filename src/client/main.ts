import {
  micSelect, camSelect, btnStart
} from './ui';
import { listDevices, previewSelectedDevices, stopPreview } from './media';
import { initWebRTC } from './webrtc';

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
  temp.getTracks().forEach(t => t.stop());
  listDevices().then(previewSelectedDevices);
});

navigator.mediaDevices.addEventListener("devicechange", () => {
  listDevices().then(previewSelectedDevices);
});
