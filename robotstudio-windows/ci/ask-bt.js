window.__bt = 'waiting';
navigator.bluetooth.requestDevice({ acceptAllDevices: true }).then(d => window.__bt = 'picked ' + d.name, e => window.__bt = e.name + ': ' + e.message);
'asked'
