// WebMCP declarative-API attributes (https://webmachinelearning.github.io/webmcp/).
/* eslint-disable @typescript-eslint/no-unused-vars -- T must match React's own declarations to merge */
// React passes these lowercase attributes through to the DOM unchanged.
import "react";

declare module "react" {
  interface FormHTMLAttributes<T> {
    toolname?: string;
    tooldescription?: string;
    toolautosubmit?: "" | "true" | "false";
  }
  interface InputHTMLAttributes<T> {
    toolparamdescription?: string;
  }
  interface SelectHTMLAttributes<T> {
    toolparamdescription?: string;
  }
  interface TextareaHTMLAttributes<T> {
    toolparamdescription?: string;
  }
}
