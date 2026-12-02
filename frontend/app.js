const accountInput = document.getElementById('accountName');
const keyInput = document.getElementById('accessKey');
const connectBtn = document.getElementById('connectBtn');
const toggleKeyBtn = document.getElementById('toggleKeyBtn');
const clearBtn = document.getElementById('clearBtn');
const connectStatus = document.getElementById('connectStatus');

const workspace = document.getElementById('workspace');
const containerSelect = document.getElementById('containerSelect');
const refreshBtn = document.getElementById('refreshBtn');
const fileInput = document.getElementById('fileInput');
const uploadBtn = document.getElementById('uploadBtn');
const uploadStatus = document.getElementById('uploadStatus');

const MAX_BYTES = 5 * 1024 * 1024;
let isConnected = false;

function setStatus(el, type, msg) {
  el.className = `status ${type}`;
  el.textContent = msg;
}

function resetWorkspace() {
  isConnected = false;
  workspace.classList.add('inactive');
  containerSelect.innerHTML = '<option value="">-- Connect first --</option>';
  containerSelect.disabled = true;
  refreshBtn.disabled = true;
  fileInput.value = '';
  fileInput.disabled = true;
  uploadBtn.disabled = true;
  uploadStatus.className = 'status';
}

function clearAll() {
  accountInput.value = '';
  keyInput.value = '';
  keyInput.type = 'password';
  toggleKeyBtn.textContent = 'Show Key';
  connectStatus.className = 'status';
  resetWorkspace();
}

toggleKeyBtn.addEventListener('click', () => {
  const hidden = keyInput.type === 'password';
  keyInput.type = hidden ? 'text' : 'password';
  toggleKeyBtn.textContent = hidden ? 'Hide Key' : 'Show Key';
});

clearBtn.addEventListener('click', clearAll);
window.addEventListener('pagehide', clearAll);

async function loadContainers() {
  const accountName = accountInput.value.trim();
  const accessKey = keyInput.value.trim();
  if (!accountName || !accessKey) {
    setStatus(connectStatus, 'err', 'Enter both Storage Account Name and Access Key.');
    return;
  }

  connectBtn.disabled = true;
  refreshBtn.disabled = true;
  setStatus(connectStatus, 'info', 'Connecting to storage account...');
  uploadStatus.className = 'status';

  try {
    const res = await fetch('/api/containers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ accountName, accessKey })
    });
    const data = await res.json();

    if (!res.ok) {
      resetWorkspace();
      setStatus(connectStatus, 'err', `Error (${res.status}): ${data.error}`);
      return;
    }

    isConnected = true;
    workspace.classList.remove('inactive');
    containerSelect.innerHTML = '';

    if (data.containers.length === 0) {
      const opt = document.createElement('option');
      opt.value = '';
      opt.textContent = '-- No containers found --';
      containerSelect.appendChild(opt);
      containerSelect.disabled = true;
      fileInput.disabled = true;
      uploadBtn.disabled = true;
      setStatus(connectStatus, 'info', 'Connected, but no containers exist yet. Create one in Azure Portal, then click Refresh.');
    } else {
      data.containers.forEach((name) => {
        const opt = document.createElement('option');
        opt.value = name;
        opt.textContent = name;
        containerSelect.appendChild(opt);
      });
      containerSelect.disabled = false;
      fileInput.disabled = false;
      uploadBtn.disabled = false;
      setStatus(connectStatus, 'ok', `Connected. Found ${data.containers.length} container(s).`);
    }
  } catch (err) {
    resetWorkspace();
    setStatus(connectStatus, 'err', 'Network error calling backend.');
  } finally {
    connectBtn.disabled = false;
    refreshBtn.disabled = !isConnected;
  }
}

connectBtn.addEventListener('click', loadContainers);
refreshBtn.addEventListener('click', loadContainers);

uploadBtn.addEventListener('click', async () => {
  const file = fileInput.files[0];
  const containerName = containerSelect.value;

  if (!containerName) {
    setStatus(uploadStatus, 'err', 'Select a container first.');
    return;
  }
  if (!file) {
    setStatus(uploadStatus, 'err', 'Pick a file to upload.');
    return;
  }
  if (file.size > MAX_BYTES) {
    setStatus(uploadStatus, 'err', 'File is larger than 5 MB.');
    return;
  }

  uploadBtn.disabled = true;
  setStatus(uploadStatus, 'info', `Uploading "${file.name}"...`);

  try {
    const formData = new FormData();
    formData.append('accountName', accountInput.value.trim());
    formData.append('accessKey', keyInput.value.trim());
    formData.append('containerName', containerName);
    formData.append('file', file);

    const res = await fetch('/api/upload', {
      method: 'POST',
      body: formData
    });
    const data = await res.json();

    if (!res.ok) {
      setStatus(uploadStatus, 'err', `Upload failed (${res.status}): ${data.error}`);
    } else {
      setStatus(uploadStatus, 'ok', data.message);
      fileInput.value = '';
    }
  } catch (err) {
    setStatus(uploadStatus, 'err', 'Network error during upload.');
  } finally {
    uploadBtn.disabled = false;
  }
});
