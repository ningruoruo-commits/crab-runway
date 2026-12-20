export const ACTIONS: readonly ['walk','run','watch','sleep','dance','sweep','carry','dad-kid','chase','skate','angry-run','juggle','cry','love','miss','hug','shy','excited','laugh','proud','comfort','wronged','gloomy','jealous','sulk','guilty','puzzled','startled','wave','type','read','tea','hop','cartwheel','scooter','cart','umbrella','snowball','balloon','paperplane','butterfly','chick','rain','beach'];
export type CrabAction = typeof ACTIONS[number];
export interface CrabState { action: CrabAction; status: string; }
export function normalizeCrabState(value?: unknown): CrabState | null;
export class CrabRunway extends HTMLElement {
  readonly state: CrabState;
  readonly ready: boolean;
  reset(): void;
  setState(value: {action: CrabAction; status?: string}): boolean;
}
declare global { interface HTMLElementTagNameMap { 'crab-runway': CrabRunway; } }
export interface CrabInput { action?: string|null; typing?: boolean; status?: string; runtime?: string|null; cue?: string|null; cueAt?: number|null; }
export function resolveAction(value?: CrabInput, now?: number): CrabAction;
export function mountCrabRunway(composer: HTMLElement, options?: {initialState?: {action:string;status?:string};initialEvent?:CrabToolEvent;showDefault?:boolean}): CrabRunway;
export interface CrabRunway { update(value?: CrabInput): void; }
export interface CrabActionSource { src: string; still?: string; label?: string; /** 每秒大约走多少像素，不写就是原地 */ speed?: number; }
export interface CrabRunway {
  setState(value: {action: string; status?: string}): boolean;
  registerAction(id: string, asset: CrabActionSource): boolean;
  removeAction(id: string): boolean;
  readonly actions: string[];
  readonly customActions: {id:string; label:string}[];
}
export function addCrabActionPicker(pet:CrabRunway, mount:HTMLElement, options?:{storageKey?:string}): {element:HTMLDetailsElement;destroy():void};
export interface GalleryAction {id:string;label?:string;src:string;still?:string;speed?:number}
export interface CrabRunway { readonly customActionPreviews: GalleryAction[]; }
export function mountCrabGallery(mount:HTMLElement, options?:{
  pet?:CrabRunway;heading?:string;open?:boolean;intervalMs?:number;
  loadActions?:(args:{signal:AbortSignal})=>Promise<GalleryAction[]>;
}):{element:HTMLElement;refresh():Promise<void>;destroy():void};

export interface CrabToolEvent {state:{action:string;status:string};asset?:GalleryAction;}
export function applyCrabToolEvent(pet:CrabRunway,event:CrabToolEvent|null):boolean;

/** Deliberate travel speed in pixels per second; zero means animate in place. */
export function runwaySpeed(action: string, customSpeed?: number, scene?: boolean, reduced?: boolean): number;
