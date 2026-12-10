import { useState } from 'react';
import { Html, Text } from '@react-three/drei';
import type { ThreeEvent } from '@react-three/fiber';

interface LevelTranslator3DProps {
  id: string;
  title: string;
  position: [number, number, number];
  oeActive: boolean;
  selected?: boolean;
  onSelect?: (id: string) => void;
  onPointerDownDrag?: (e: ThreeEvent<PointerEvent>) => void;
}

export function LevelTranslator3D({
  id,
  title,
  position,
  oeActive,
  selected = false,
  onSelect,
  onPointerDownDrag,
}: LevelTranslator3DProps) {
  const [hovered, setHovered] = useState(false);

  return (
    <group
      position={position}
      onPointerDown={onPointerDownDrag}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        setHovered(false);
        document.body.style.cursor = 'auto';
      }}
      onClick={(e) => {
        e.stopPropagation();
        onSelect?.(id);
      }}
    >
      {/* Purple Tri-State 5V->3.3V Level Translator PCB */}
      <mesh castShadow receiveShadow>
        <boxGeometry args={[1.3, 0.1, 0.9]} />
        <meshStandardMaterial
          color="#581c87"
          roughness={0.4}
          metalness={0.25}
          emissive={selected ? '#a855f7' : hovered ? '#c084fc' : oeActive ? '#7e22ce' : '#000000'}
          emissiveIntensity={selected ? 0.65 : hovered ? 0.4 : oeActive ? 0.35 : 0}
        />
      </mesh>
      {/* Tri-state buffer IC */}
      <mesh position={[0, 0.09, 0]} castShadow>
        <boxGeometry args={[0.45, 0.08, 0.38]} />
        <meshStandardMaterial color="#0f172a" />
      </mesh>
      {/* OE Status LED */}
      <mesh position={[0.45, 0.07, -0.25]}>
        <boxGeometry args={[0.1, 0.04, 0.1]} />
        <meshStandardMaterial
          color={oeActive ? '#22c55e' : '#64748b'}
          emissive={oeActive ? '#22c55e' : '#000000'}
          emissiveIntensity={oeActive ? 0.9 : 0}
        />
      </mesh>
      <Text position={[0, 0.06, 0.3]} rotation={[-Math.PI / 2, 0, 0]} fontSize={0.095} color="#f3e8ff">
        {title}
      </Text>
      <Text position={[0, 0.06, -0.3]} rotation={[-Math.PI / 2, 0, 0]} fontSize={0.075} color={oeActive ? '#86efac' : '#cbd5e1'}>
        {oeActive ? '5V->3.3V OE=1' : '5V->3.3V Hi-Z'}
      </Text>
      {hovered && (
        <Html position={[0, 0.45, 0]} center distanceFactor={9} style={{ pointerEvents: 'none' }}>
          <div className="px-2 py-1 rounded bg-slate-950/95 border border-purple-400 text-[11px] font-mono text-purple-200 whitespace-nowrap">
            {title}: {oeActive ? 'DRIVING 3.3V MISO' : 'HIGH-Z ISOLATED'}
          </div>
        </Html>
      )}
    </group>
  );
}
