type MenuType = 1 | 2;

/** 菜单可配置的按钮操作 */
type MenuPermission = "query" | "add" | "modify" | "delete";

type MenuNode = {
  id: number | string;
  parentId: number | string;
  name: string;
  path: string;
  /** 1 目录，2 菜单 */
  type?: MenuType;
  icon?: string;
  children?: MenuNode[];
  /** 该菜单可配置的按钮操作清单；目录一般为 [] */
  permission?: MenuPermission[] | string[] | null;
  permKey?: string;
  status?: number;
  sort?: number;
  remark?: string;
  i18n?: Array<{
    locale: string;
    name: string;
  }>;
  i18ns?: Array<{
    id: 0 | 1;
    name: string;
  }>;
};

type CreateMenuRequest = {
  parentId?: number | string;
  name: string;
  path: string;
  type?: MenuType;
  icon?: string;
  status?: number;
  remark?: string;
  i18n: Array<{
    locale: string;
    name: string;
  }>;
  /** 可配置按钮操作；目录传 [] */
  permission?: string[] | null;
};

type UpdateMenuRequest = {
  id: number | string;
  parentId?: number | string;
  name?: string;
  path?: string;
  type?: MenuType;
  icon?: string;
  status?: number;
  remark?: string;
  i18n?: Array<{
    locale: string;
    name: string;
  }>;
  /** 可配置按钮操作；目录传 [] */
  permission?: string[] | null;
};

type UpdateMenu = {
  id?: number | string | null;
  parentId: number | string;
  path: string;
  /** 1 目录，2 菜单 */
  type: MenuType;
  i18ns: Array<{
    id: 0 | 1;
    name: string;
  }>;
  icon: string;
  permKey?: string;
  /** 可配置按钮操作；目录传 []，菜单自行声明 */
  permission?: string[] | null;
  status?: number;
  sort?: number;
};

type SortMenu = {
  id: number | string;
  sort: number;
};

export type {
  MenuType,
  MenuPermission,
  MenuNode,
  CreateMenuRequest,
  UpdateMenuRequest,
  UpdateMenu,
  SortMenu,
};
