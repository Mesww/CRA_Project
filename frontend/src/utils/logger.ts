import { IS_DEVELOPMENT } from "../config/default";

type LogLevel = "debug" | "info" | "warn" | "error";
const formatLogValues = (values: unknown[]) =>
  values.join(" ");
const writeLog = (level: LogLevel, ...messages: unknown[]) => {
  if (!IS_DEVELOPMENT && level === "debug") {
    return;
  }
  const timestamp = new Date().toISOString();
  const formattedMessage = `[${timestamp}] [${level.toUpperCase()}] ${formatLogValues(messages)}`;
  switch (level) {
    case "debug":
        console.log(formattedMessage);
      break;
    case "warn":
      console.warn(formattedMessage);
      break;
    case "error":
      console.error(formattedMessage);
      break;
  }
};


export const logger = {
    error: (...values: unknown[]) => writeLog('error', ...values),
    warn: (...values: unknown[]) => writeLog('warn', ...values),
    info: (...values: unknown[]) => writeLog('info', ...values),
    debug: (...values: unknown[]) => writeLog('debug', ...values),
};
