export type PictoColour =
  | 'ink'
  | 'teal'
  | 'mint'
  | 'coral'
  | 'peach'
  | 'sun'
  | 'amber'
  | 'cream'
  | 'sky';

export type PictoShape = [colour: PictoColour, outline: string, strokeWidth?: number];
