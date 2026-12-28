import { Component } from "react";
export class SceneBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback || null : this.props.children;
  }
}
export function SceneFallback({ name }) {
  return (
    <picture style={{ display: "contents" }}>
      <source media="(max-width: 760px)" srcSet={"/images/fallbacks/" + name + "-sm.webp"} />
      <img
        className="forge-poster"
        alt=""
        draggable="false"
        fetchpriority={name === "dumbbell" ? "high" : "auto"}
        src={"/images/fallbacks/" + name + ".webp"}
      />
    </picture>
  );
}
