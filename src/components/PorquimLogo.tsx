import React from 'react';
import Svg, { Circle, Path } from 'react-native-svg';

interface ObscureLogoProps {
  size?: number;
  color?: string;
}

/**
 * Minimalist geometric eclipse + spark mark for Obscure Day.
 */
export function ObscureLogo({ size = 26, color = '#11181C' }: ObscureLogoProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M15.6 4.4A8.2 8.2 0 1 0 19.6 15.6A6.4 6.4 0 1 1 15.6 4.4Z"
        stroke={color}
        strokeWidth={1.9}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M17.5 4.5v3M16 6h3"
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
      />
      <Circle cx={19.5} cy={10.5} r={1.05} fill={color} />
    </Svg>
  );
}
