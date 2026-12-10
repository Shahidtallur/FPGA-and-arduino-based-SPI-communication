import { useState } from 'react';
import { Html, Text } from '@react-three/drei';
import type { ThreeEvent } from '@react-three/fiber';

interface ArduinoUno3DProps {
  position?: [number, number, number];
  label?: string;
  selectedId?: string | null;
  onSelectComponent?: (id: string, focusPos: [number, number, number]) => void;
  onDoubleClickComponent?: (id: string, focusPos: [number, number, number]) => void;
  isActiveSlave?: boolean;
  onPointerDownDrag?: (e: ThreeEvent<PointerEvent>) => void;
}

export function ArduinoUno3D({
  position = [0, 0, 0],
  label = 'ARDUINO UNO R3',
  selectedId,
  onSelectComponent,
  onDoubleClickComponent,
  isActiveSlave = false,
  onPointerDownDrag,
}: ArduinoUno3DProps) {
  const [hovered, setHovered] = useState<string | null>(null);

  const handleClick = (id: string, localPos: [number, number, number]) => (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    onSelectComponent?.(id, [position[0] + localPos[0], position[1] + localPos[1], position[2] + localPos[2]]);
  };

  const handleDblClick = (id: string, localPos: [number, number, number]) => (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    onDoubleClickComponent?.(id, [position[0] + localPos[0], position[1] + localPos[1], position[2] + localPos[2]]);
  };

  const partProps = (id: string, localPos: [number, number, number]) => ({
    onPointerOver: (e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation();
      setHovered(id);
      document.body.style.cursor = 'pointer';
    },
    onPointerOut: () => {
      setHovered((prev) => (prev === id ? null : prev));
      document.body.style.cursor = 'auto';
    },
    onClick: handleClick(id, localPos),
    onDoubleClick: handleDblClick(id, localPos),
  });

  const emissiveFor = (id: string, base = '#000000') => {
    if (selectedId === id) return '#22d3ee';
    if (hovered === id) return '#38bdf8';
    return base;
  };
  const intensityFor = (id: string, base = 0) => {
    if (selectedId === id) return 0.85;
    if (hovered === id) return 0.5;
    return base;
  };

  return (
    <group position={position} onPointerDown={onPointerDownDrag}>
      {/* Main Arduino Uno R3 Teal-Blue PCB */}
      <mesh receiveShadow castShadow position={[0, 0, 0]}>
        <boxGeometry args={[3.4, 0.1, 2.3]} />
        <meshStandardMaterial
          color="#0b647d"
          roughness={0.38}
          metalness={0.22}
          emissive={isActiveSlave ? '#06b6d4' : '#000000'}
          emissiveIntensity={isActiveSlave ? 0.25 : 0}
        />
      </mesh>

      <Text position={[0.1, 0.056, -0.42]} rotation={[-Math.PI / 2, 0, 0]} fontSize={0.13} color="#e0f2fe">
        {label}
      </Text>

      {/* 1. ATmega328P 28-pin DIP Microcontroller */}
      <group position={[0.35, 0.12, 0.25]} {...partProps('atmega328p', [0.35, 0.16, 0.25])}>
        <mesh castShadow>
          <boxGeometry args={[1.55, 0.12, 0.42]} />
          <meshStandardMaterial
            color="#0f172a"
            emissive={emissiveFor('atmega328p')}
            emissiveIntensity={intensityFor('atmega328p')}
          />
        </mesh>
        <Text position={[0, 0.065, 0]} rotation={[-Math.PI / 2, 0, 0]} fontSize={0.075} color="#94a3b8">
          ATMEGA328P-PU
        </Text>
      </group>

      {/* 2. USB Type-B Connector */}
      <mesh position={[-1.55, 0.22, -0.55]} castShadow {...partProps('usb-b', [-1.55, 0.24, -0.55])}>
        <boxGeometry args={[0.56, 0.34, 0.48]} />
        <meshStandardMaterial
          color="#cbd5e1"
          metalness={0.85}
          roughness={0.2}
          emissive={emissiveFor('usb-b')}
          emissiveIntensity={intensityFor('usb-b')}
        />
      </mesh>

      {/* 3. DC Power Jack */}
      <mesh position={[-1.52, 0.2, 0.65]} castShadow {...partProps('dc-jack', [-1.52, 0.22, 0.65])}>
        <boxGeometry args={[0.58, 0.3, 0.4]} />
        <meshStandardMaterial
          color="#090d16"
          emissive={emissiveFor('dc-jack')}
          emissiveIntensity={intensityFor('dc-jack')}
        />
      </mesh>

      {/* 4. Reset Button */}
      <mesh position={[-1.32, 0.13, -0.92]} castShadow {...partProps('reset-btn', [-1.32, 0.18, -0.92])}>
        <boxGeometry args={[0.2, 0.12, 0.2]} />
        <meshStandardMaterial
          color="#ef4444"
          emissive={emissiveFor('reset-btn')}
          emissiveIntensity={intensityFor('reset-btn')}
        />
      </mesh>

      {/* 5. 16 MHz Crystal Oscillator */}
      <mesh position={[-0.45, 0.1, 0.0]} castShadow {...partProps('crystal-16mhz', [-0.45, 0.14, 0.0])}>
        <boxGeometry args={[0.38, 0.08, 0.16]} />
        <meshStandardMaterial
          color="#e2e8f0"
          metalness={0.9}
          roughness={0.18}
          emissive={emissiveFor('crystal-16mhz')}
          emissiveIntensity={intensityFor('crystal-16mhz')}
        />
      </mesh>

      {/* 6. 5V Voltage Regulator */}
      <mesh position={[-1.05, 0.11, 0.65]} castShadow {...partProps('volt-reg', [-1.05, 0.15, 0.65])}>
        <boxGeometry args={[0.28, 0.1, 0.24]} />
        <meshStandardMaterial
          color="#1e293b"
          emissive={emissiveFor('volt-reg')}
          emissiveIntensity={intensityFor('volt-reg')}
        />
      </mesh>

      {/* 7-12. Top Female Header: Individual SPI Pins (D13, D12, D11, D10) + Digital D0-D9 + UART */}
      {[
        { id: 'pin-d13-sck', x: -0.76, color: '#eab308', text: '13' },
        { id: 'pin-d12-miso', x: -0.59, color: '#22c55e', text: '12' },
        { id: 'pin-d11-mosi', x: -0.42, color: '#3b82f6', text: '11' },
        { id: 'pin-d10-ss', x: -0.25, color: '#ef4444', text: '10' },
      ].map((spiPin) => (
        <group
          key={spiPin.id}
          position={[spiPin.x, 0.16, -0.98]}
          {...partProps(spiPin.id, [spiPin.x, 0.2, -0.98])}
        >
          <mesh>
            <boxGeometry args={[0.14, 0.22, 0.2]} />
            <meshStandardMaterial
              color={spiPin.color}
              emissive={emissiveFor(spiPin.id, spiPin.color)}
              emissiveIntensity={intensityFor(spiPin.id, 0.2)}
            />
          </mesh>
          <Text position={[0, 0.12, 0.18]} rotation={[-Math.PI / 2, 0, 0]} fontSize={0.07} color="#ffffff">
            {`D${spiPin.text}`}
          </Text>
        </group>
      ))}

      {/* Digital / PWM Pins D2-D9 */}
      <mesh position={[0.45, 0.16, -0.98]} {...partProps('digital-pins', [0.55, 0.2, -0.98])}>
        <boxGeometry args={[1.1, 0.22, 0.2]} />
        <meshStandardMaterial
          color="#0f172a"
          emissive={emissiveFor('digital-pins')}
          emissiveIntensity={intensityFor('digital-pins')}
        />
      </mesh>

      {/* UART Pins D0-D1 */}
      <mesh position={[1.18, 0.16, -0.98]} {...partProps('uart-pins', [1.18, 0.2, -0.98])}>
        <boxGeometry args={[0.32, 0.22, 0.2]} />
        <meshStandardMaterial
          color="#1e293b"
          emissive={emissiveFor('uart-pins')}
          emissiveIntensity={intensityFor('uart-pins')}
        />
      </mesh>

      {/* Bottom Headers: Power/GND + Analog A0-A3 + I2C A4-A5 */}
      <mesh position={[-0.05, 0.16, 0.98]} {...partProps('power-gnd-pins', [-0.05, 0.2, 0.98])}>
        <boxGeometry args={[1.1, 0.22, 0.2]} />
        <meshStandardMaterial
          color="#0f172a"
          emissive={emissiveFor('power-gnd-pins')}
          emissiveIntensity={intensityFor('power-gnd-pins')}
        />
      </mesh>
      <mesh position={[0.8, 0.16, 0.98]} {...partProps('analog-pins', [0.85, 0.2, 0.98])}>
        <boxGeometry args={[0.52, 0.22, 0.2]} />
        <meshStandardMaterial
          color="#1e293b"
          emissive={emissiveFor('analog-pins')}
          emissiveIntensity={intensityFor('analog-pins')}
        />
      </mesh>
      <mesh position={[1.22, 0.16, 0.98]} {...partProps('i2c-pins', [1.15, 0.2, 0.98])}>
        <boxGeometry args={[0.28, 0.22, 0.2]} />
        <meshStandardMaterial
          color="#0284c7"
          emissive={emissiveFor('i2c-pins')}
          emissiveIntensity={intensityFor('i2c-pins')}
        />
      </mesh>

      {/* 15. ICSP 6-Pin Header */}
      <mesh position={[1.38, 0.14, 0.0]} {...partProps('icsp-header', [1.35, 0.2, 0.0])}>
        <boxGeometry args={[0.24, 0.18, 0.34]} />
        <meshStandardMaterial
          color="#eab308"
          metalness={0.7}
          roughness={0.3}
          emissive={emissiveFor('icsp-header')}
          emissiveIntensity={intensityFor('icsp-header')}
        />
      </mesh>

      {/* 16-17. Status LEDs (ON, TX, RX, L) */}
      <group position={[-0.55, 0.09, -0.35]} {...partProps('status-leds', [-0.55, 0.14, -0.35])}>
        <mesh position={[0, 0, 0]}>
          <boxGeometry args={[0.1, 0.04, 0.08]} />
          <meshStandardMaterial color="#22c55e" emissive="#22c55e" emissiveIntensity={0.85} />
        </mesh>
        <mesh position={[0.18, 0, 0]}>
          <boxGeometry args={[0.1, 0.04, 0.08]} />
          <meshStandardMaterial
            color={isActiveSlave ? '#f59e0b' : '#451a03'}
            emissive={isActiveSlave ? '#f59e0b' : '#000000'}
            emissiveIntensity={isActiveSlave ? 0.9 : 0}
          />
        </mesh>
      </group>

      {hovered && (
        <Html position={[0, 0.72, 0]} center distanceFactor={8} style={{ pointerEvents: 'none' }}>
          <div className="px-2.5 py-1 rounded bg-slate-950/95 border border-cyan-400/60 text-xs font-mono text-cyan-200 whitespace-nowrap shadow-lg">
            {hovered.replace(/-/g, ' ').toUpperCase()} — Click to inspect
          </div>
        </Html>
      )}
    </group>
  );
}
