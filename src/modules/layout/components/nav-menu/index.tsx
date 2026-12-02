import MenuNav from "../menu-nav"
import type { StoreMenu } from "types/menu"

/**
 * Desktop header navigation: exactly the backend "main-header" menu, nothing
 * else. The parent only renders this when the menu has items.
 */
const NavMenu = ({ menu }: { menu: StoreMenu }) => <MenuNav items={menu.items} />

export default NavMenu
