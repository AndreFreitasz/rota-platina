import { contextBridge } from "electron";

// Ponte mínima: a página só fica sabendo que está no app de PC. Nada de Node exposto.
contextBridge.exposeInMainWorld("rotaPlatina", Object.freeze({ plataforma: "pc" }));
