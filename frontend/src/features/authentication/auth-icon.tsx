import Svg, { Path } from 'react-native-svg';

const paths = {
  person: 'M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21v-2a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v2Z',
  mail: 'M3 5h18v14H3zM3 6l9 7 9-7',
  lock: 'M7 10V7a5 5 0 0 1 10 0v3M5 10h14v11H5zM12 14v3',
  eye: 'M2 12s3.8-6 10-6 10 6 10 6-3.8 6-10 6S2 12 2 12Zm13 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
  eyeOff: 'm3 3 18 18M10 6a11 11 0 0 1 2 0c6.2 0 10 6 10 6a16 16 0 0 1-3 3M6 7.5A17 17 0 0 0 2 12s3.8 6 10 6a11 11 0 0 0 4-.8',
  heart: 'M12 21 4 13a5 5 0 0 1 8-6 5 5 0 0 1 8 6Z',
  sparkle: 'M12 3c0 5-4 9-9 9 5 0 9 4 9 9 0-5 4-9 9-9-5 0-9-4-9-9Z',
  back: 'M19 12H5m6-6-6 6 6 6',
  signIn: 'M10 5h10v14H10M3 12h12m-4-4 4 4-4 4',
  addPerson: 'M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM2 21v-2a5 5 0 0 1 5-5h4a5 5 0 0 1 4 2M19 13v8m-4-4h8',
} as const;

interface AuthIconProps {
  name: keyof typeof paths;
  color: string;
  size?: number;
}

export function AuthIcon({ name, color, size = 18 }: AuthIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      <Path d={paths[name]} fill="none" stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}
