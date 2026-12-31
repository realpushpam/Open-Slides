export type WorkspaceMode = 'writing' | 'layout' | 'minimal';

export interface DocMeta {
  title: string;
  author?: string;
  keywords?: string[];
  createdAt: string;
  updatedAt: string;
  dictionary?: string[];
}

export interface FlowBlock {
  id: string;
  kind: 'paragraph' | 'heading' | 'list' | 'table' | 'math' | 'callout';
  level?: 1 | 2 | 3 | 4 | 5 | 6;
  dir?: 'auto' | 'ltr' | 'rtl';
  styleId?: string;
  html: string;
  redactIds?: string[];
  sectionId: string;
}

export interface CanvasLayer {
  id: string;
  name: string;
  type: 'text' | 'image' | 'rect' | 'path' | 'qr' | 'chart' | 'group';
  parentId?: string | null;
  hidden?: boolean;
  locked?: boolean;
  redacted?: boolean;
  transform: { x: number; y: number; w: number; h: number; rot: number; sx: number; sy: number; skewX?: number };
  style: { fill?: string; stroke?: string; strokeWidth?: number; dash?: number[]; radius?: number; opacity?: number; blend?: string };
  payload: Record<string, unknown>;
}

export interface SectionSpec {
  id: string;
  orientation: 'portrait' | 'landscape';
  pageSize: { w: number; h: number; bleedMm?: number; marginMm?: number };
  columns: { count: number; gapPx: number; baselinePx?: number };
  masterId?: string;
  headerFooter: { firstDifferent?: boolean; oddEven?: boolean; header?: string; footer?: string; pageNums?: boolean };
}

export interface DocumentModel {
  version: 2;
  meta: DocMeta;
  mode: WorkspaceMode;
  sections: SectionSpec[];
  flows: FlowBlock[];
  layersBySection: Record<string, CanvasLayer[]>;
  swatches: { doc: string[]; recent: string[] };
  citations: Array<{ id: string; style: 'APA' | 'MLA' | 'IEEE'; raw: string }>;
  comments: Array<{ id: string; targetId: string; author: string; text: string; resolved?: boolean }>;
}
