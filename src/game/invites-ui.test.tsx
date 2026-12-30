import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { activeChapter } from "./chapters";
import { BlackBerry } from "./components/BlackBerry";
import { CityMap } from "./components/CityMap";
import { Meal } from "./components/Meal";
import { answerTo, type Ask } from "./invites";
import { useGame } from "./store";
import { useUi } from "./ui";

const g = () => useGame.getState();
const LINES = activeChapter().invites!.people;
beforeEach(() => {
  g().start({ title: "Mx", name: "Test", portrait: "diplomat-1", bio: "", traits: [] });
  useGame.setState({ events: [], pending: [], arrived: true });
  useUi.getState().clear();
  useUi.getState().sitDown(null);
});
afterEach(cleanup);

const seed = (ask: Ask, kind: string) => {
  let n = 1;
  while (answerTo({ ...g(), seed: n }, ask).kind !== kind) n++;
  useGame.setState({ seed: n });
};
const contacts = () => {
  render(<BlackBerry />);
  fireEvent.click(screen.getByRole("button", { name: /BlockBerry phone/ }));
  fireEvent.click(screen.getByRole("button", { name: /^Contacts/ }));
};
const button = (name: RegExp | string) => screen.getByRole("button", { name });

describe("inviting from the phone", () => {
  it("shows people with their faces, not a list to scroll through", () => {
    contacts();
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
    expect(button(/^Sola Dewrin/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Director Ndao/ })).not.toBeInTheDocument();
  });
  it("offers only places that suit the guest", () => {
    useGame.setState({ metPeople: ["protocol"] });
    contacts();
    fireEvent.click(button(/^Director Ndao/));
    const places = screen.getByRole("group", { name: "Where?" });
    expect(within(places).queryByRole("button", { name: /kitchen/ })).not.toBeInTheDocument();
    expect(
      within(places).queryByRole("button", { name: /Quiet Amendment/ }),
    ).not.toBeInTheDocument();
    expect(within(places).getByRole("button", { name: /Chez Marcel/ })).toBeInTheDocument();
  });
  it("calls, and shows the answer and the appointment at once", () => {
    seed({ guest: "sola", venue: "local", day: 1, block: 1, by: "call" }, "yes");
    contacts();
    fireEvent.click(button(/^Sola Dewrin/));
    fireEvent.click(button(/^Today, lunch/));
    fireEvent.click(button(/Auntie’s Courtyard/));
    fireEvent.click(button("Call Sola"));
    expect(screen.getByText(LINES["sola"]!.yes)).toBeInTheDocument();
    expect(g().outings[0]).toMatchObject({ guest: "sola", state: "agreed" });
    expect(g().pending).toEqual([]);
    fireEvent.click(button("Call it off"));
    expect(g().outings[0]?.state).toBe("off");
  });
  it("takes a suggestion with one tap", () => {
    seed({ guest: "sola", venue: "local", day: 1, block: 1, by: "call" }, "time");
    contacts();
    fireEvent.click(button(/^Sola Dewrin/));
    fireEvent.click(button(/^Today, lunch/));
    fireEvent.click(button(/Auntie’s Courtyard/));
    fireEvent.click(button("Call Sola"));
    fireEvent.click(button(/^Good\./));
    expect(g().outings[0]?.state).toBe("agreed");
  });
  it("counts an answer to a text until it is read", () => {
    useGame.setState({
      block: 1,
      outings: [
        {
          id: 1,
          guest: "sola",
          venue: "local",
          day: 1,
          block: 3,
          by: "text",
          state: "agreed",
          reply: "Yes, thank you.",
          news: true,
        },
      ],
    });
    render(<BlackBerry />);
    fireEvent.click(screen.getByRole("button", { name: /BlockBerry phone.*1 new answer/ }));
    fireEvent.click(screen.getByRole("button", { name: /^Contacts/ }));
    fireEvent.click(button(/^Sola Dewrin/));
    expect(screen.getByText("Yes, thank you.")).toBeInTheDocument();
    expect(g().outings[0]?.news).toBe(false);
  });
  it("opens the right person when something else asks for it", () => {
    useUi.getState().open("invite", "ketu");
    render(<BlackBerry />);
    expect(button("Call Ketu")).toBeInTheDocument();
  });
});

describe("going there", () => {
  const lunch = (venue = "local", guest = "sola") =>
    useGame.setState({
      block: 1,
      outings: [
        { id: 1, guest, venue, day: 1, block: 1, by: "call", state: "agreed", reply: "Yes." },
      ],
    });
  it("starts from a face on the town map", () => {
    lunch();
    render(
      <>
        <CityMap onEnter={() => {}} />
        <Meal />
      </>,
    );
    fireEvent.click(button(/^Lunch with Sola at Auntie’s Courtyard/));
    expect(screen.getByRole("dialog")).toHaveTextContent("Lunch with Sola");
    expect(g().pending).toEqual([]);
    fireEvent.click(button(/^Take a taxi there/));
    expect(screen.getByRole("dialog")).toHaveTextContent("drawer that is not on the list");
    fireEvent.click(button(/Keep it\. I do not need to know\./));
    expect(screen.getByText(/dessert for both of you/)).toBeInTheDocument();
    expect(g().pending).toHaveLength(1);
    fireEvent.click(button("Go back to work"));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
  it("says before the way there that there are not enough points", () => {
    lunch();
    useGame.setState({
      pending: [{ id: "x", kind: "work", source: "x", text: "", effects: {}, timeCost: 3 }],
    });
    useUi.getState().sitDown(1);
    render(<Meal />);
    expect(screen.getByRole("alert")).toHaveTextContent(/points/);
    expect(button(/^Take a taxi there/)).toBeDisabled();
  });
  it("sends the player back to the embassy for the kitchen", () => {
    lunch("embassy");
    useGame.setState({ location: "ministry" });
    useUi.getState().sitDown(1);
    render(<Meal />);
    fireEvent.click(button(/Go back to the embassy/));
    expect(useUi.getState().request).toMatchObject({ target: "travel", id: "embassy" });
  });
});
