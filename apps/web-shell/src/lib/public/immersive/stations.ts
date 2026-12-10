export type ImmersiveLocale = 'en' | 'hi';

export type StationId =
  | 'overview'
  | 'space'
  | 'science'
  | 'engineering';

export type Position3D = [number, number, number];

export interface ImmersiveStation {
  id: StationId;
  title: Record<ImmersiveLocale, string>;
  description: Record<ImmersiveLocale, string>;
  camera: Position3D;
  target: Position3D;
  color: string;
}

export const immersiveStations:
  readonly ImmersiveStation[] = [
    {
      id: 'overview',
      title: {
        en: 'Discovery centre',
        hi: 'खोज केंद्र',
      },
      description: {
        en: 'Explore a virtual educational room with three interactive learning stations.',
        hi: 'तीन इंटरैक्टिव शिक्षण केंद्रों वाले आभासी कक्ष का अन्वेषण करें।',
      },
      camera: [11, 9, 15],
      target: [0, 1, 0],
      color: '#818cf8',
    },
    {
      id: 'space',
      title: {
        en: 'Space observatory',
        hi: 'अंतरिक्ष वेधशाला',
      },
      description: {
        en: 'Observe a simplified star and planetary orbit model from different angles.',
        hi: 'तारे और ग्रह की कक्षा के सरल मॉडल को विभिन्न कोणों से देखें।',
      },
      camera: [-6, 4.6, 5.8],
      target: [-4.2, 1.8, -2.5],
      color: '#818cf8',
    },
    {
      id: 'science',
      title: {
        en: 'Molecular laboratory',
        hi: 'आणविक प्रयोगशाला',
      },
      description: {
        en: 'Inspect the bent structure of a water molecule and its constituent atoms.',
        hi: 'जल के अणु की मुड़ी हुई संरचना और उसके परमाणुओं को देखें।',
      },
      camera: [3.5, 4.5, 8],
      target: [0, 1.8, 2],
      color: '#2dd4bf',
    },
    {
      id: 'engineering',
      title: {
        en: 'Engineering workshop',
        hi: 'अभियांत्रिकी कार्यशाला',
      },
      description: {
        en: 'Explore a simplified pair of gears rotating in opposite directions.',
        hi: 'विपरीत दिशाओं में घूमते दो गियर के सरल मॉडल का अन्वेषण करें।',
      },
      camera: [7, 4.5, 6],
      target: [4.2, 1.8, -2.5],
      color: '#fbbf24',
    },
  ];

export function getImmersiveStation(
  id: StationId,
): ImmersiveStation {
  return immersiveStations.find(
    (station) => station.id === id,
  ) ?? immersiveStations[0];
}
