import Card from "../../../components/ui/Card";
import DataTable from "../../../components/ui/DataTable";
import { count, money } from "../shopFormat";

const right = "text-right tabular-nums";

const ProductsCard = ({ products, currency }) => (
  <Card title="Best sellers" description="By sales, before refunds">
    <DataTable
      columns={[
        { key: "name", header: "Product", render: (p) => <span className="block max-w-64 truncate sm:max-w-80" title={p.name}>{p.name}</span> },
        { key: "qty", header: "Sold", className: right, render: (p) => count(p.qty) },
        { key: "sales", header: "Sales", className: `${right} font-medium`, render: (p) => money(p.sales, currency) },
      ]}
      rows={products.slice(0, 10)}
      rowKey={(p) => `${p.productId}:${p.name}`}
      emptyMessage="Nothing sold in these dates."
    />
  </Card>
);

export default ProductsCard;
