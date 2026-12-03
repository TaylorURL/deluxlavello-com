import { Component } from 'react';
import { Link } from 'react-router-dom';

// Catches a page that failed to load, so React does not unmount the whole
// site. Sits above the Suspense boundary so header and footer stay up.
export default class RouteBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };
  }

  static getDerivedStateFromError() {
    return { failed: true };
  }

  // Clears on a new address, so another link works without a reload.
  componentDidUpdate(previous) {
    if (previous.at !== this.props.at && this.state.failed) {
      this.setState({ failed: false });
    }
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <section className="hero band pb-20 pt-24 max-[860px]:pb-14 max-[860px]:pt-16">
        <div className="mx-auto w-[calc(100%-2.5rem)] max-w-shell flex flex-col *:m-0 gap-8">
          <span className="eyebrow">Delux Financial Solutions</span>
          <h1 className="display text-hero max-w-[46ch] [overflow-wrap:anywhere]">
            This page did not finish loading
          </h1>
          <p className="max-w-[58ch] text-md text-soft [overflow-wrap:anywhere]">
            The site was updated while this tab was open, so part of this page was no longer where
            the browser went looking. Loading it again picks up the current version.
          </p>
          <div className="flex flex-wrap gap-3 self-start max-w-full">
            <button
              className="btn btn--gold"
              type="button"
              onClick={() => window.location.reload()}
            >
              Load the Page Again
            </button>
            <Link className="btn btn--ghost" to="/">
              Back to Home
            </Link>
          </div>
        </div>
      </section>
    );
  }
}
