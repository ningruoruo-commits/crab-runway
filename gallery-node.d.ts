export function readCrabActionDirectory(directory:string, options?:{assetBase?:string;speeds?:Record<string,number>;onWarning?:(message:string)=>void}):Promise<{id:string;label:string;src:string;speed?:number}[]>;
type ToolPropertySet = {type:string;properties:{action:{type:string;enum:string[];description:string};status:{type:string;description:string}};required:string[];additionalProperties:boolean};
interface ToolHeader {name:string;description:string;}
export function prepareCrabTurn(directory:string,options?:{assetBase?:string;speeds?:Record<string,number>;onWarning?:(message:string)=>void}):Promise<{
  tools:{claude:ToolHeader&{input_schema:ToolPropertySet};openai:ToolHeader&{parameters:ToolPropertySet}};
  event(args:unknown):import('./index.js').CrabToolEvent|null;
}>;
