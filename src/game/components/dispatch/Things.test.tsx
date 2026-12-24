import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { THINGS } from "../../dispatch/types";
import { Things } from "./Things";

afterEach(cleanup);

it("has a picture for every thing that the content may name", () => {
  const { container } = render(<Things things={[...THINGS]} />);
  const missing = [...container.querySelectorAll("img")].flatMap((img, i) =>
    img.getAttribute("src") ? [] : [THINGS[i]],
  );
  expect(missing).toEqual([]);
});

it("takes no space when a scene shows nothing special", () => {
  expect(render(<Things things={undefined} />).container).toBeEmptyDOMElement();
});
