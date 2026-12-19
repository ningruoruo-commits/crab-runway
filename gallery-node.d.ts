export function readCrabActionDirectory(directory:string, options?:{assetBase?:string;onWarning?:(message:string)=>void}):Promise<{id:string;label:string;src:string}[]>;
