import Hls from "hls.js";
import { HLSProvider, HLSProviderLoader } from "@vidstack/react";

/**
 * Subclass of Vidstack's HLS provider loader that wires the bundled
 * ``hls.js`` constructor into the provider before it tries to load any
 * source.
 *
 * Why this exists: ``HLSProviderLoader`` defaults ``library`` to a jsdelivr
 * URL. That fails in our environment (no outbound to the public CDN from
 * the dev container) and then Vidstack reports ``Media Error`` /
 * ``HLS error`` even though hls.js is installed locally. By setting
 * ``provider.library = Hls`` synchronously after construction, we skip
 * the network fetch and use the in-bundle constructor instead.
 */
export class LocalHLSProviderLoader extends HLSProviderLoader {
  override load(context: unknown): Promise<HLSProvider> {
    return super.load(context).then((provider) => {
      // ``library`` accepts a constructor, a loader function, or a URL.
      // Passing the Hls class directly is the lowest-latency option.
      provider.library = Hls;
      return provider;
    });
  }
}
