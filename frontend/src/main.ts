import { createTaskApi } from "./taskApi";
import { mountTaskPanel } from "./taskPanel";

const api = createTaskApi("/api");
const root = document.getElementById("app");
if (root === null) throw new Error("找不到 #app 挂载点");
mountTaskPanel(root, api);
