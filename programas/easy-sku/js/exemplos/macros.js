// Macros curtas e genéricas para o exemplo do Banco de Macros.
export const MACROS_DE_EXEMPLO = [
  { name: "Tirar espaços sobrando", code: `Sub TirarEspacos()\n    Dim celula As Range\n    For Each celula In Selection\n        If Not celula.HasFormula And VarType(celula.Value) = vbString Then\n            celula.Value = Application.WorksheetFunction.Trim(celula.Value)\n        End If\n    Next celula\nEnd Sub` },
  { name: "Pintar SKU cadastrado de amarelo", code: `Sub PintarCadastrado()\n    Selection.Interior.Color = RGB(255, 255, 0)\nEnd Sub` },
  { name: "Congelar a primeira linha", code: `Sub CongelarCabecalho()\n    ActiveWindow.FreezePanes = False\n    ActiveWindow.ScrollRow = 1\n    ActiveWindow.SplitColumn = 0\n    ActiveWindow.SplitRow = 1\n    ActiveWindow.FreezePanes = True\nEnd Sub` },
];
