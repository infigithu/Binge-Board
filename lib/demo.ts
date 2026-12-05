export type MediaItem={id:string;name:string;dateWatched:string|null;type:string|null;status:string|null;genres:string[];rating:number|null;cover:string|null;url?:string;editedAt?:string;tmdb?:any};
export const demoItems:MediaItem[]=[
{id:'1',name:'Interstellar',dateWatched:'2026-08-12',type:'Movie',status:'Watched',genres:['Mystery','Drama','Sci-Fi'],rating:5,cover:'',url:'#'},
{id:'2',name:'Stranger Things',dateWatched:'2026-08-16',type:'Web-Series',status:'Watched',genres:['Drama','Sci-Fi'],rating:5,cover:'',url:'#'},
{id:'3',name:'The Truman Show',dateWatched:null,type:'Movie',status:'Want-to-watch',genres:['Drama'],rating:null,cover:'',url:'#'},
{id:'4',name:'The Big Short',dateWatched:null,type:'Movie',status:'Want-to-watch',genres:['Comedy','Thriller'],rating:null,cover:'',url:'#'},
{id:'5',name:'The Imitation Game',dateWatched:null,type:'Movie',status:'Want-to-watch',genres:['Thriller','War'],rating:null,cover:'',url:'#'},
{id:'6',name:'Oppenheimer',dateWatched:null,type:'Movie',status:'Watched',genres:['Drama','History'],rating:5,cover:'',url:'#'},
{id:'7',name:'Kanatara',dateWatched:'2026-08-05',type:'Movie',status:'Watched',genres:[],rating:null,cover:'',url:'#'},
{id:'8',name:'The Social Dilemma',dateWatched:null,type:'Documentary',status:'Watched',genres:['Documentary'],rating:null,cover:'',url:'#'}];
