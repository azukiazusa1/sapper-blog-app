import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { changeTheme, getTheme, initTheme } from "./darkTheme";

const createClassList = () => {
  const classes = new Set<string>();
  return {
    add: (name: string) => {
      classes.add(name);
    },
    remove: (name: string) => {
      classes.delete(name);
    },
    contains: (name: string) => classes.has(name),
  };
};

const createStorage = () => {
  const store: Record<string, string> = {};
  return new Proxy(store, {
    get(target, prop: string) {
      if (prop === "getItem") {
        return (key: string) => (key in target ? target[key] : null);
      }
      if (prop === "setItem") {
        return (key: string, value: string) => {
          target[key] = value;
        };
      }
      if (prop === "removeItem") {
        return (key: string) => {
          delete target[key];
        };
      }
      return target[prop];
    },
  });
};

describe("darkTheme", () => {
  let classList: ReturnType<typeof createClassList>;
  let dataset: Record<string, string>;
  let storage: Record<string, string>;
  let prefersDark = false;

  beforeEach(() => {
    classList = createClassList();
    dataset = {};
    storage = createStorage();
    prefersDark = false;

    vi.stubGlobal("document", {
      documentElement: {
        classList,
        dataset,
      },
    });
    vi.stubGlobal("localStorage", storage);
    vi.stubGlobal("window", {
      matchMedia: vi.fn(() => ({ matches: prefersDark })),
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  test("changeTheme('light') で dark クラスを外し data-theme='light' を設定する", () => {
    classList.add("dark");
    changeTheme("light");

    expect(classList.contains("dark")).toBe(false);
    expect(dataset.theme).toBe("light");
    expect(getTheme()).toBe("light");
  });

  test("changeTheme('dark') で dark クラスを付与し data-theme='dark' を設定する", () => {
    changeTheme("dark");

    expect(classList.contains("dark")).toBe(true);
    expect(dataset.theme).toBe("dark");
    expect(getTheme()).toBe("dark");
  });

  test("changeTheme('system') は OS がダークのとき dark クラスを付与し data-theme='system' を設定する", () => {
    prefersDark = true;
    changeTheme("system");

    expect(classList.contains("dark")).toBe(true);
    expect(dataset.theme).toBe("system");
    expect(getTheme()).toBe("system");
  });

  test("changeTheme('system') は OS がライトのとき dark クラスを外し data-theme='system' を設定する", () => {
    classList.add("dark");
    prefersDark = false;
    changeTheme("system");

    expect(classList.contains("dark")).toBe(false);
    expect(dataset.theme).toBe("system");
    expect(getTheme()).toBe("system");
  });

  test("initTheme は未保存時に system として初期化し OS のダーク設定を反映する", () => {
    prefersDark = true;
    initTheme();

    expect(dataset.theme).toBe("system");
    expect(classList.contains("dark")).toBe(true);
    expect(storage.theme).toBe("system");
  });

  test("initTheme は保存済みの light を復元する", () => {
    storage.theme = "light";
    classList.add("dark");
    initTheme();

    expect(dataset.theme).toBe("light");
    expect(classList.contains("dark")).toBe(false);
  });

  test("initTheme は保存済みの dark を復元する", () => {
    storage.theme = "dark";
    initTheme();

    expect(dataset.theme).toBe("dark");
    expect(classList.contains("dark")).toBe(true);
  });
});
