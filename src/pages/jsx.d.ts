// attr:theme={...} on any element gives it that theme's colors (theme.css)
import "solid-js";

declare module "solid-js" {
  namespace JSX {
    interface ExplicitAttributes {
      theme: string;
    }
  }
}
