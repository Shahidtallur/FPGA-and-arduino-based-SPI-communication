import { useState } from 'react';
import { Html, Text } from '@react-three/drei';
import type { ThreeEvent } from '@react-three/fiber';

export interface VirtualSensorNode {
  id: string;
  name: string;
  pinLabel: string;
  color: string;
  position: [number, number, number];
  valueText: string;
}

interface VirtualSensors3DProps {
  nodes: VirtualSensorNode[];
  selectedId?: string | null;
  onSelectSensor?: (node: VirtualSensorNode) => void;
  onDragNode?: (id: string, e: ThreeEvent<PointerEvent>) => void;
}

export function VirtualSensors3D({
  nodes,
  selectedId,
  onSelectSensor,
  onDragNode,
}: VirtualSensors3DProps) {
  const [hovered, setHovered] = useState<string | null>(null);

  return (
    <group>
      {nodes.map((node) => {
        const isSel = selectedId === node.id;
        const isHov = hovered === node.id;
        return (
          <group
            key={node.id}
            position={node.position}
            onPointerDown={(e) => onDragNode?.(node.id, e)}
            onPointerOver={(e) => {
              e.stopPropagation();
              setHovered(node.id);
              document.body.style.cursor = 'pointer';
            }}
            onPointerOut={() => {
              setHovered((prev) => (prev === node.id ? null : prev));
              document.body.style.cursor = 'auto';
            }}
            onClick={(e) => {
              e.stopPropagation();
              onSelectSensor?.(node);
            }}
          >
            <mesh castShadow receiveShadow>
              <boxGeometry args={[0.95, 0.14, 0.72]} />
              <meshStandardMaterial
                color={node.color}
                roughness={0.4}
                metalness={0.2}
                emissive={isSel ? '#22d3ee' : isHov ? '#38bdf8' : '#000000'}
                emissiveIntensity={isSel ? 0.7 : isHov ? 0.45 : 0}
              />
            </mesh>
            {/* Sensor element cap */}
            <mesh position={[0, 0.11, -0.08]}>
              <cylinderGeometry args={[0.14, 0.14, 0.1, 16]} />
              <meshStandardMaterial color="#e2e8f0" metalness={0.6} roughness={0.3} />
            </mesh>
            <Text position={[0, 0.08, 0.18]} rotation={[-Math.PI / 2, 0, 0]} fontSize={0.075} color="#ffffff">
              {`${node.name} (${node.pinLabel})`}
            </Text>
            <Text position={[0, 0.08, -0.25]} rotation={[-Math.PI / 2, 0, 0]} fontSize={0.08} color="#fde047">
              {node.valueText}
            </Text>
            {isHov && (
              <Html position={[0, 0.45, 0]} center distanceFactor={9} style={{ pointerEvents: 'none' }}>
                <div className="px-2 py-1 rounded bg-slate-950/95 border border-cyan-400 text-[11px] font-mono text-cyan-200 whitespace-nowrap">
                  {node.name}: {node.valueText}
                </div>
              </Html>
            )}
          </group>
        );
      })}
    </group>
  );
}
