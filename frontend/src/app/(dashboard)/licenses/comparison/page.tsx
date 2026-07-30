"use client";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableHeader, TableHead, TableBody, TableRow, TableCell } from "@/components/ui/table";
import { Check, X, Minus } from "lucide-react";

const products = [
  { name: "AutoCAD", vendor: "Autodesk", price: "₩6,500,000/년", type: "구독" },
  { name: "ZWCAD", vendor: "ZWSOFT", price: "₩1,200,000 (영구)", type: "영구" },
  { name: "BricsCAD", vendor: "Bricsys", price: "₩1,800,000 (영구)", type: "영구/구독" },
];

const features = [
  { name: "2D 도면 작성", autocad: true, zwcad: true, bricscad: true },
  { name: "3D 모델링", autocad: true, zwcad: "기본", bricscad: true },
  { name: "DWG 호환성", autocad: true, zwcad: true, bricscad: true },
  { name: "LISP 지원", autocad: true, zwcad: true, bricscad: true },
  { name: ".NET API", autocad: true, zwcad: true, bricscad: true },
  { name: "BIM 지원", autocad: "별도 제품", zwcad: false, bricscad: true },
  { name: "Sheet Metal", autocad: false, zwcad: false, bricscad: true },
  { name: "클라우드 협업", autocad: true, zwcad: false, bricscad: "제한적" },
  { name: "영구 라이선스", autocad: false, zwcad: true, bricscad: true },
  { name: "네트워크 라이선스", autocad: false, zwcad: true, bricscad: true },
  { name: "한국어 지원", autocad: true, zwcad: true, bricscad: true },
  { name: "무료 뷰어", autocad: true, zwcad: true, bricscad: true },
];

function FeatureCell({ value }: { value: boolean | string }) {
  if (value === true) return <Check className="w-5 h-5 text-green-500 mx-auto" />;
  if (value === false) return <X className="w-5 h-5 text-red-400 mx-auto" />;
  return <span className="text-xs text-yellow-600 dark:text-yellow-400">{value}</span>;
}

export default function ComparisonPage() {
  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold text-gray-900 dark:text-white">CAD 제품 비교</h2>

      <div className="grid grid-cols-3 gap-4">
        {products.map((p) => (
          <Card key={p.name}>
            <CardContent className="pt-6 text-center">
              <h3 className="text-xl font-bold text-gray-900 dark:text-white">{p.name}</h3>
              <p className="text-sm text-gray-500 mt-1">{p.vendor}</p>
              <p className="text-2xl font-bold text-brand-blue dark:text-blue-400 mt-3">{p.price}</p>
              <Badge color={p.type === "구독" ? "orange" : "green"} className="mt-2">{p.type}</Badge>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader><CardTitle>기능 비교</CardTitle></CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <tr>
                <TableHead>기능</TableHead>
                <TableHead className="text-center">AutoCAD</TableHead>
                <TableHead className="text-center">ZWCAD</TableHead>
                <TableHead className="text-center">BricsCAD</TableHead>
              </tr>
            </TableHeader>
            <TableBody>
              {features.map((f) => (
                <TableRow key={f.name}>
                  <TableCell className="font-medium">{f.name}</TableCell>
                  <TableCell className="text-center"><FeatureCell value={f.autocad} /></TableCell>
                  <TableCell className="text-center"><FeatureCell value={f.zwcad} /></TableCell>
                  <TableCell className="text-center"><FeatureCell value={f.bricscad} /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
