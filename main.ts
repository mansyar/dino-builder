import { trace } from "./src/boot-trace";
import "./index.css";
import "./src/game/stage";
import "./src/game/game";
import { bootAudio } from "./src/boot-audio";

trace("main-body-start");
bootAudio();
trace("main-body-end");
