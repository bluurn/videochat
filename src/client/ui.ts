export const setupSection = document.getElementById("setupSection")!;
export const callSection = document.getElementById("callSection")!;
export const localPreview = document.getElementById("localPreview") as HTMLVideoElement;
export const localVideo = document.getElementById("localVideo") as HTMLVideoElement;
export const remoteVideo = document.getElementById("remoteVideo") as HTMLVideoElement;
export const micSelect = document.getElementById("micSelect") as HTMLSelectElement;
export const camSelect = document.getElementById("camSelect") as HTMLSelectElement;
export const btnStart = document.getElementById("btnStart") as HTMLButtonElement;
export const btnMute = document.getElementById("btnMute") as HTMLButtonElement;
export const btnCamera = document.getElementById("btnCamera") as HTMLButtonElement;
export const btnHangup = document.getElementById("btnHangup") as HTMLButtonElement;
const statusEl = document.getElementById("status")!;

export const showSetup = () => {
  setupSection.style.display = "block";
  callSection.style.display = "none";
};

export const showCall = () => {
  setupSection.style.display = "none";
  callSection.style.display = "block";
};

export const updateStatus = (text: string, statusClass: string = "status-waiting") => {
  statusEl.textContent = text;
  statusEl.className = statusClass;
};
