type MenuType = 1 | 2;

type MenuNode = {
  id: number | string;
  parentId: number | string;
  name: string;
  path: string;
  /** 1 目录，2 菜单 */
  type?: MenuType;
  icon?: string;
  children?: MenuNode[];
  permission?: string;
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
  permission?: string;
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
  permission?: string;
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
  status?: number;
  sort?: number;
};

type SortMenu = {
  id: number | string;
  sort: number;
};

export type {
  MenuType,
  MenuNode,
  CreateMenuRequest,
  UpdateMenuRequest,
  UpdateMenu,
  SortMenu,
};
