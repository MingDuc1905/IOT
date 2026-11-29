import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export class SerialClient {
  constructor(port = 'COM5', baud = 115200) {
    this.port = port;
    this.baud = baud;
    this.child = null;
    this.connected = false;
    this.latestData = null;
    this.lastSeen = null;
    this.reconnectTimer = null;
    this.isStopping = false;
    this.buffer = '';
  }

  start() {
    this.isStopping = false;
    this.connect();
  }

  connect() {
    if (this.isStopping || this.child) return;

    const scriptPath = path.join(__dirname, 'serialBridge.ps1');
    const args = [
      '-NoProfile',
      '-ExecutionPolicy',
      'Bypass',
      '-File',
      scriptPath,
      this.port,
      String(this.baud),
    ];

    try {
      this.child = spawn('powershell.exe', args, {
        windowsHide: true,
        stdio: ['ignore', 'pipe', 'pipe'],
      });

      this.child.stdout.setEncoding('utf8');
      this.child.stdout.on('data', (chunk) => {
        this.handleChunk(chunk);
      });

      this.child.stderr.setEncoding('utf8');
      this.child.stderr.on('data', (errChunk) => {
        const text = errChunk.trim();
        if (text) {
          console.warn(`[SERIAL-USB-WARN] ${text}`);
        }
      });

      this.child.on('close', (code) => {
        this.connected = false;
        this.child = null;
        if (!this.isStopping) {
          // Thử kết nối lại sau 2.5s nếu bị ngắt kết nối
          this.reconnectTimer = setTimeout(() => this.connect(), 2500);
        }
      });

      this.child.on('error', (err) => {
        console.error('[SERIAL-USB-ERROR]', err.message);
        this.connected = false;
        if (this.child) {
          this.child.kill();
          this.child = null;
        }
      });
    } catch (e) {
      console.error('[SERIAL-USB-SPAWN-ERROR]', e.message);
      this.connected = false;
      this.reconnectTimer = setTimeout(() => this.connect(), 3000);
    }
  }

  handleChunk(chunk) {
    this.buffer += chunk;
    const lines = this.buffer.split(/\r?\n/);
    this.buffer = lines.pop() || ''; // giữ lại phần chưa hoàn thành

    for (const line of lines) {
      this.parseLine(line.trim());
    }
  }

  parseLine(line) {
    if (!line) return;

    if (line.startsWith('CONNECTED:')) {
      this.connected = true;
      console.log(`🔌 [SERIAL-USB] Đã kết nối thành công tới cổng ${this.port}`);
      return;
    }

    if (line.startsWith('SERIAL_ERROR:')) {
      this.connected = false;
      return;
    }

    // Mẫu: [DATA] Count: -967580 | V_diff: 0.00 mV | P: 0.000 Bar | dP/dt: 0.000 Bar/s | Trạng thái: LOW_PRESSURE
    const match = line.match(
      /\[DATA\]\s+Count:\s*(-?\d+)\s*\|\s*V_diff:\s*([-\d.]+)\s*mV\s*\|\s*P:\s*([-\d.]+)\s*Bar\s*\|\s*dP\/dt:\s*([-\d.]+)\s*Bar\/s\s*\|\s*Trạng thái:\s*(\w+)/
    );

    if (match) {
      this.connected = true;
      this.lastSeen = Date.now();
      this.latestData = {
        node_id: 'NODE-01',
        raw_adc: parseInt(match[1], 10),
        voltage_mv: parseFloat(match[2]),
        pressure_raw: parseFloat(match[3]),
        dp_dt: parseFloat(match[4]),
        status: match[5],
        timestamp: new Date().toISOString(),
      };
    }
  }

  getLatestSample() {
    if (!this.connected || !this.latestData) return null;
    // Nếu quá 3 giây không có bản tin mới thì coi như mất kết nối
    if (Date.now() - (this.lastSeen || 0) > 3000) {
      this.connected = false;
      return null;
    }
    return this.latestData;
  }

  getStatus() {
    const isLive = this.connected && this.lastSeen && Date.now() - this.lastSeen <= 3000;
    return {
      connected: !!isLive,
      port: this.port,
      lastSeen: this.lastSeen,
    };
  }

  stop() {
    this.isStopping = true;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.child) {
      this.child.kill();
      this.child = null;
    }
    this.connected = false;
  }
}

