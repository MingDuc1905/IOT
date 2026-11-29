import { describe, it, expect } from 'vitest';
import { SerialClient } from '../services/serialClient.js';

describe('SerialClient Parser', () => {
  it('correctly parses ESP8266 telemetry line', () => {
    const client = new SerialClient('COM5', 115200);
    const line = '[DATA] Count: -967580 | V_diff: 1.25 mV | P: 0.220 Bar | dP/dt: 0.005 Bar/s | Trạng thái: NORMAL';
    
    client.parseLine(line);

    expect(client.connected).toBe(true);
    const sample = client.getLatestSample();
    expect(sample).not.toBeNull();
    expect(sample.raw_adc).toBe(-967580);
    expect(sample.voltage_mv).toBe(1.25);
    expect(sample.pressure_raw).toBe(0.22);
    expect(sample.dp_dt).toBe(0.005);
    expect(sample.status).toBe('NORMAL');
    expect(sample.node_id).toBe('NODE-01');
  });

  it('marks connected on CONNECTED message', () => {
    const client = new SerialClient('COM5', 115200);
    client.parseLine('CONNECTED:COM5');
    expect(client.connected).toBe(true);
  });

  it('handles negative counts and zero pressure', () => {
    const client = new SerialClient('COM5', 115200);
    client.parseLine('[DATA] Count: -12345 | V_diff: 0.00 mV | P: 0.000 Bar | dP/dt: -0.085 Bar/s | Trạng thái: RAPID_DROP');
    
    const sample = client.getLatestSample();
    expect(sample.raw_adc).toBe(-12345);
    expect(sample.voltage_mv).toBe(0.0);
    expect(sample.pressure_raw).toBe(0.0);
    expect(sample.dp_dt).toBe(-0.085);
    expect(sample.status).toBe('RAPID_DROP');
  });
});

