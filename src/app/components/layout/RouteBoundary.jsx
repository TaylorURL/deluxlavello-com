import { Component } from 'react';
import { Link } from 'react-router-dom';

// The page area's last resort. A page that fails to arrive throws where React
// is rendering, and an error with no boundary over it costs the whole root:
// React unmounts everything, so a reader who was looking at a finished page
// watches the header, the page and the footer go white together. That is the
// worst version of a missing file and it is the one this prevents.
//
// It sits above the loading boundary rather than inside it, because what
// fails is the page's own arrival. The site around it keeps rendering, so
// whatever is on screen is still a page of this site with a way off it.
export default class RouteBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };
  }

  static getDerivedStateFromError() {
    return { failed: true };
  }

  // The reader who taps another link has asked for a different page, and that
  // page has its own file and may well arrive. Clearing on the address is what
  // lets them leave without reloading.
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
