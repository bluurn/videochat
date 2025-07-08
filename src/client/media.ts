import { camSelect, micSelect, localPreview } from './ui';

let previewStream: MediaStream;

export const listDevices = async () => {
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

export const previewSelectedDevices = async () => {
  const audioId = micSelect.value;
  const videoId = camSelect.value;

  if (previewStream) {
    previewStream.getTracks().forEach(t => t.stop());
  }

  previewStream = await navigator.mediaDevices.getUserMedia({
    audio: { deviceId: audioId ? { exact: audioId } : undefined },
    video: { deviceId: videoId ? { exact: videoId } : undefined }
  });

  localPreview.srcObject = previewStream;
};

export const stopPreview = () => {
  if (previewStream) previewStream.getTracks().forEach(t => t.stop());
};
