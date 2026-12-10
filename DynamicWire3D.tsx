import { useMemo, useRef, useState } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import type { WireDefinition } from '../../types/lab';

interface DynamicWire3DProps {
  wire: WireDefinition;
  start: [number, number, number];
  end: [number, number, number];
  archHeight?: number;
  active?: boolean;
  highlighted?: boolean;
  selected?: boolean;
  onSelect?: (wire: WireDefinition) => void;
}

export function DynamicWire3D({
  wire,
  start,
  end,
  archHeight = 0.7,
  active = false,
  highlighted = false,
  selected = false,
  onSelect,
}: DynamicWire3DProps) {
  const [hovered, setHovered] = useState(false);
  const pulseRef = useRef<THREE.Mesh>(null);

  const { geometry, curve } = useMemo(() => {
    const p0 = new THREE.Vector3(...start);
    const p2 = new THREE.Vector3(...end);
    const mid = p0.clone().add(p2).multiplyScalar(0.5);
    mid.y += archHeight;
    const bezier = new THREE.QuadraticBezierCurve3(p0, mid, p2);
    const geo = new THREE.TubeGeometry(bezier, 28, selected || highlighted ? 0.045 : 0.028, 8, false);
    return { geometry: geo, curve: bezier };
  }, [start, end, archHeight, selected, highlighted]);

  useFrame(({ clock }) => {
    if (!pulseRef.current || !active) return;
    const t = (clock.getElapsedTime() * 1.4) % 1;
    const pos = curve.getPointAt(t);
    pulseRef.current.position.copy(pos);
  });

  return (
    <group>
      <mesh
        geometry={geometry}
        onPointerOver={(e: ThreeEvent<PointerEvent>) => {
          e.stopPropagation();
          setHovered(true);
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          setHovered(false);
          document.body.style.cursor = 'auto';
        }}
        onClick={(e: ThreeEvent<MouseEvent>) => {
          e.stopPropagation();
          onSelect?.(wire);
        }}
      >
        <meshStandardMaterial
          color={wire.color}
          roughness={0.35}
          metalness={0.2}
          emissive={selected || highlighted || active ? wire.color : '#000000'}
          emissiveIntensity={selected ? 0.9 : active || highlighted ? 0.55 : hovered ? 0.45 : 0}
        />
      </mesh>

      {active && (
        <mesh ref={pulseRef}>
          <sphereGeometry args={[0.07, 12, 12]} />
          <meshStandardMaterial color="#ffffff" emissive={wire.color} emissiveIntensity={1.4} />
        </mesh>
      )}

      {hovered && (
        <Html
          position={curve.getPointAt(0.5)}
          center
          distanceFactor={9}
          style={{ pointerEvents: 'none' }}
        >
          <div className="px-2.5 py-1 rounded bg-slate-950/95 border border-cyan-400/70 text-[11px] font-mono text-slate-100 whitespace-nowrap shadow-xl">
            <span className="font-bold text-cyan-300">{wire.signal}</span> ({wire.color_name}) | {wire.source_pin} → {wire.dest_pin}
          </div>
        </Html>
      )}
    </group>
  );
}
