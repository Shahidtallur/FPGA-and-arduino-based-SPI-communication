import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';

interface CameraRigProps {
  targetPosition: [number, number, number];
  cameraPosition: [number, number, number];
  transitionKey: number;
  enabled?: boolean;
}

export function SmoothCameraRig({
  targetPosition,
  cameraPosition,
  transitionKey,
  enabled = true,
}: CameraRigProps) {
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const { camera } = useThree();
  const isAnimating = useRef(false);
  const desiredPos = useRef(new THREE.Vector3(...cameraPosition));
  const desiredTarget = useRef(new THREE.Vector3(...targetPosition));

  useEffect(() => {
    desiredPos.current.set(...cameraPosition);
    desiredTarget.current.set(...targetPosition);
    isAnimating.current = true;
  }, [cameraPosition, targetPosition, transitionKey]);

  useFrame((_, delta) => {
    if (!isAnimating.current || !controlsRef.current) return;
    const step = Math.min(1, delta * 5.5);
    camera.position.lerp(desiredPos.current, step);
    controlsRef.current.target.lerp(desiredTarget.current, step);
    controlsRef.current.update();

    if (
      camera.position.distanceTo(desiredPos.current) < 0.03 &&
      controlsRef.current.target.distanceTo(desiredTarget.current) < 0.03
    ) {
      isAnimating.current = false;
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      enabled={enabled}
      enableDamping
      dampingFactor={0.08}
      minDistance={1.8}
      maxDistance={24}
      maxPolarAngle={Math.PI * 0.48}
      onStart={() => {
        isAnimating.current = false;
      }}
    />
  );
}
