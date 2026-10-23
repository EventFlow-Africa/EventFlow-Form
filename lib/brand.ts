export type LogoAsset = { src: string; width: number; height: number };
export const BRAND: {
  name: string;
  logos: { onLight: LogoAsset; onDark: LogoAsset; iconOnLight: LogoAsset; iconOnDark: LogoAsset };
} = {
  name: "EventFlow Forms",
  logos: {
    onLight: { src: "/brand/logo-on-light.png", width: 640, height: 160 },
    onDark: { src: "/brand/logo-on-dark.png", width: 640, height: 160 },
    iconOnLight: { src: "/brand/icon-on-light.png", width: 160, height: 160 },
    iconOnDark: { src: "/brand/icon-on-dark.png", width: 160, height: 160 },
  },
};