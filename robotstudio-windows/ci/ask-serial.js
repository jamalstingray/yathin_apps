window.__serial = 'waiting';
navigator.serial.requestPort().then(p => window.__serial = 'picked a port', e => window.__serial = e.name + ': ' + e.message);
'asked'
