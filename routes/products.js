var express = require('express')
var router = express.Router()

const { Logger } = require('../repository/helper/logger')
const { DataModeling } = require('../repository/model/bmssmodel')
const mysql = require('../repository/helper/bmssdb')
const helper = require('../repository/helper/customhelper')
const dictionary = require('../repository/helper/dictionary')
const { Validator } = require('../repository/controller/middleware')
const { Check, Query, Transaction, SelectAll } = require('../repository/utility/query.util')
const { Master } = require('../database/model/Master')
const { Product } = require('../database/model/Product')

/* GET home page. */
router.get('/', function (req, res, next) {
  Validator(req, res, 'products')
})

module.exports = router

router.get('/load', (req, res) => {
  try {
    let sql = `
        SELECT 
            mp_productid as productid, mp_description as description, mp_price as price, mc_categoryname as category, 
            mp_barcode as barcode, mp_status as status, mp_createdby as createdby, 
            mp_createddate as createddate, mp_cost as cost, mp_productimage as productimage
        FROM master_product
        INNER JOIN master_category on mp_category = mc_categorycode
        ORDER BY mp_description;`

    mysql.SelectResult(sql, (err, result) => {
      if (err) {
        console.log(err)
        return res.json({
          msg: err,
        })
      }
      res.json({
        msg: 'success',
        data: result,
      })
    })
  } catch (error) {
    res.json({
      msg: error,
    })
  }
})

router.post('/load/:id', (req, res) => {
  try {
    const id = req.params.id
    const branchid = req.body.branchid
    const sql = `SELECT * FROM product_inventory WHERE pi_productid = '${id}' AND pi_branchid = '${branchid}'`
    // //console.log(sql);
    mysql.SelectResult(sql, (err, result) => {
      if (err) {
        console.log(err)
        return res.json({
          msg: err,
        })
      }
      const data = DataModeling(result, 'pi_')
      res.json({
        msg: 'success',
        data: data,
      })
    })
  } catch (error) {
    res.json({
      msg: error,
    })
  }
})

router.get('/inventory', (req, res) => {
  try {
    let sql = ` SELECT 
                mp_productid AS id,
                mp_description AS productname,
                mp_price AS price,
                mc_categoryname AS category,
                mp_cost AS cost,
                SUM(pi.pi_quantity) AS stocks
            FROM master_product mp
            INNER JOIN master_category mc ON mp.mp_category = mc.mc_categorycode
            INNER JOIN product_inventory pi ON mp.mp_productid = pi.pi_productid
            GROUP BY mp.mp_productid
            ORDER BY mp.mp_description;`

    mysql.SelectResult(sql, (err, result) => {
      if (err) {
        console.log(err)
        return res.json({
          msg: err,
        })
      }
      res.json({
        msg: 'success',
        data: result,
      })
    })
  } catch (error) {
    res.json({
      msg: error,
    })
  }
})

router.post('/image', (req, res) => {
  try {
    let id = req.body.productid
    let sql = `SELECT mp_productimage as productimage FROM master_product WHERE mp_productid = '${id}';`

    mysql.SelectResult(sql, (err, result) => {
      if (err) {
        return res.json({
          msg: err,
        })
      }
      //console.log('Query: ' + sql)
      res.json({
        msg: 'success',
        data: result,
      })
    })
  } catch (error) {
    res.json({
      msg: error,
    })
  }
})

router.post('/all/images', (req, res) => {
  try {
    let sql = `SELECT mp_productid as id, mp_productimage as image FROM master_product`

    mysql.SelectResult(sql, (err, result) => {
      if (err) {
        console.log(err)
        return res.json({
          msg: err,
        })
      }
      //console.log('Query: ' + sql)
      res.json({
        msg: 'success',
        data: result,
      })
    })
  } catch (error) {
    res.json({
      msg: error,
    })
  }
})

router.post('/save', (req, res) => {
  try {
    let description = req.body.description
    let price = req.body.price
    let productimage = req.body.productimage
    let barcode = req.body.barcode
    let category = req.body.category
    let cost = req.body.cost ? req.body.cost : 0.0
    let status = dictionary.GetValue(dictionary.ACT())
    let createdby = req.session.employeeid
    let createdate = helper.GetCurrentDatetime()
    let quantity = 0
    let productid = ''
    let previousprice = 0
    let pricechange = 0
    let pricechangedate = ''
    let dataproductprice = []
    let datacategory = []
    let branchid = []
    let data = []

    let sampleData = {
      description: description,
      price: price,
      productimage: productimage,
      barcode: barcode,
      category: category,
      cost: cost,
      status: status,
      createdby: createdby,
      createdate: createdate,
    }

    //console.log(sampleData)

    let select_branch = `select * from master_branch`

    mysql.Select(select_branch, 'MasterBranch', (err, result) => {
      if (err) {
        return res.json({
          msg: err,
        })
      }
      result.forEach((item, index) => {
        let id = item.branchid
        branchid.push(id)
      })

      //console.log(helper.GetCurrentDatetime())
    })

    // let check_category = `select * from master_category where mc_categorycode='${category}'`;
    // mysql.Select(check_category, "MasterPositionType", (err, result) => {
    //     if (err) console.error("Error: ", err);

    //     if (result.length != 0) {
    //     } else {
    //           datacategory.push([
    //               category,
    //               status,
    //               createdby,
    //               createdate
    //           ]);

    //           mysql.InsertTable("master_category", datacategory, (err, result) => {
    //             if (err) console.error("Error: ", err);
    //           });
    //     }
    // });

    //#region GENERAL SAVE
    let sql_check = `select * from master_product where mp_description='${description}' and mp_category='${category}'`
    mysql.Select(sql_check, 'MasterProduct', (err, result) => {
      if (err) console.error('Error: ', err)

      if (result.length != 0) {
        return res.status(401).json({
          msg: 'exist',
        })
      } else {
        data.push([
          description,
          price,
          category,
          barcode,
          productimage,
          status,
          createdby,
          createdate,
          cost,
        ])

        mysql.InsertTable('master_product', data, (err, result) => {
          if (err) console.error('Error: ', err)
          productid = result[0]['id']
          // console.log(productid);

          branchid.forEach((branchId) => {
            let inventoryid = productid + branchId
            let check_inventory = `SELECT * FROM product_inventory WHERE pi_productid='${productid}' AND pi_branchid='${branchId}'`

            mysql.Select(check_inventory, 'ProductInventory', (err, result) => {
              if (err) {
                console.error('Error: ', err)
              } else {
                if (result.length !== 0) {
                  //console.log(`Product Exists: ${productid} and branchid: ${branchId}`)
                } else {
                  let productinventory = [[inventoryid, productid, branchId, quantity, category]]

                  mysql.InsertTable('product_inventory', productinventory, (err, result) => {
                    if (err) {
                      console.error('Error: ', err)
                    } else {
                      // console.log(
                      //   `Product inventory added for productid: ${productid} and branchid: ${branchId}`
                      // )
                      let loglevel = dictionary.INF()
                      let source = dictionary.MSTR()
                      let message = `${dictionary.GetValue(
                        dictionary.INSD(),
                      )} -  [Product Inventory] [ID: ${inventoryid}, Product ID: ${productid}, Branch: ${branchId}, Quantity: ${quantity}]`
                      let user = req.session.employeeid

                      Logger(loglevel, source, message, user)
                    }
                  })
                }
              }
            })
          })

          let check_data = `select * from product_price where pp_product_id='${productid}'`
          mysql.Select(check_data, 'ProductPrice', (err, result) => {
            if (err) console.error('Error: ', err)

            if (result.length != 0) {
            } else {
              dataproductprice.push([
                productid,
                description,
                barcode,
                productimage,
                price,
                category,
                previousprice,
                pricechange,
                pricechangedate,
                status,
                createdby,
                createdate,
              ])

              mysql.InsertTable('product_price', dataproductprice, (err, result) => {
                if (err) console.error('Error: ', err)
                let id = result[0].id
                let loglevel = dictionary.INF()
                let source = dictionary.MSTR()
                let message = `${dictionary.GetValue(
                  dictionary.INSD(),
                )} -  [Product Price] [ID:${id}, Product ID:${productid}, Name:${description}]`
                let user = createdby ? createdby : req.session.employeeid

                Logger(loglevel, source, message, user)
              })
            }
          })

          let loglevel = dictionary.INF()
          let source = dictionary.MSTR()
          let message = `${dictionary.GetValue(dictionary.INSD())} -  [${'Master Products'}]`
          let user = createdby ? createdby : req.session.employeeid

          Logger(loglevel, source, message, user)

          res.json({
            msg: 'success',
            data: result,
          })
        })
      }
    })
    //#endregion
  } catch (error) {
    res.json({
      msg: error,
    })
  }
})

router.patch('/status', (req, res) => {
  try {
    let productid = req.body.productid
    let status =
      req.body.status == dictionary.GetValue(dictionary.ACT())
        ? dictionary.GetValue(dictionary.INACT())
        : dictionary.GetValue(dictionary.ACT())
    let data = [status, productid]
    //console.log(data)

    let sql_Update = `UPDATE master_product 
                    SET mp_status = ?
                    WHERE mp_productid = ?`

    mysql.UpdateMultiple(sql_Update, data, (err, result) => {
      if (err) console.error('Error: ', err)

      let loglevel = dictionary.INF()
      let source = dictionary.MSTR()
      let message = `${dictionary.GetValue(dictionary.UPDT())} -  [${sql_Update}]`
      let user = req.session.employeeid

      Logger(loglevel, source, message, user)

      res.json({
        msg: 'success',
      })
    })
  } catch (error) {
    res.json({
      msg: error,
    })
  }
})

router.patch('/edit', (req, res) => {
  try {
    const { productid, description, productimage, barcode, category, cost } = req.body

    let data = []
    let priceData = []
    let sql_Update = `UPDATE master_product SET`

    if (description) {
      sql_Update += ` mp_description = ?,`
      data.push(description)
    }

    if (productimage) {
      sql_Update += ` mp_productimage = ?,`
      data.push(productimage)
    }

    if (barcode) {
      sql_Update += ` mp_barcode = ?,`
      data.push(barcode)
    }

    if (category) {
      sql_Update += ` mp_category = ?,`
      data.push(category)
    }

    if (cost) {
      sql_Update += ` mp_cost = ?,`
      data.push(cost)
    }

    sql_Update = sql_Update.slice(0, -1)
    sql_Update += ` WHERE mp_productid = ?;`
    data.push(productid)

    let sql_check = `SELECT * FROM master_product WHERE mp_description='${description}'`

    if (description || productimage || barcode || category) {
      let sql_Update_product_price = `UPDATE product_price SET`

      if (description) {
        sql_Update_product_price += ` pp_description = ?,`
        priceData.push(description)
      }

      if (productimage) {
        sql_Update_product_price += ` pp_product_image = ?,`
        priceData.push(productimage)
      }

      if (barcode) {
        sql_Update_product_price += ` pp_barcode = ?,`
        priceData.push(description)
      }

      if (category) {
        sql_Update_product_price += ` pp_category = ?,`
        priceData.push(category)
      }

      sql_Update_product_price = sql_Update_product_price.slice(0, -1)
      sql_Update_product_price += ` WHERE pp_product_id = ?;`
      priceData.push(productid)

      mysql.UpdateMultiple(sql_Update_product_price, priceData, (err, result) => {
        if (err) console.error('Error: ', err)
        //console.log(result);
        let loglevel = dictionary.INF()
        let source = dictionary.MSTR()
        let message = `${dictionary.GetValue(dictionary.UPDT())} -  [${sql_Update_product_price}]`
        let user = req.session.employeeid

        Logger(loglevel, source, message, user)
      })
    }

    mysql.Select(sql_check, 'MasterProduct', (err, result) => {
      if (err) {
        console.error('Error: ', err)
        return res.json({
          msg: 'error',
        })
      }

      if (result.length === 1) {
        return res.json({
          msg: 'duplicate',
        })
      } else {
        mysql.UpdateMultiple(sql_Update, data, (err, result) => {
          if (err) console.error('Error: ', err)
          //console.log(result);
          let loglevel = dictionary.INF()
          let source = dictionary.MSTR()
          let message = `${dictionary.GetValue(dictionary.UPDT())} -  [${sql_Update}]`
          let user = req.session.employeeid

          Logger(loglevel, source, message, user)
        })

        res.json({
          msg: 'success',
        })
      }
    })
  } catch (error) {
    res.json({
      msg: 'error',
    })
  }
})

router.post('/getproduct', (req, res) => {
  try {
    let description = req.body.description
    let sql = `select mp_productid, mp_description from master_product where mp_description = '${description}'`

    mysql.Select(sql, 'MasterProduct', (err, result) => {
      if (err) {
        return res.json({
          msg: err,
        })
      }
      //console.log(result, sql)
      res.json({
        msg: 'success',
        data: result,
      })
    })
  } catch (error) {
    res.json({
      msg: error,
    })
  }
})

router.get('/getproductdetails', (req, res) => {
  try {
    let productid = req.query.productid
    // console.log(productid)
    let sql = `select * from master_product where mp_productid = '${productid}'`

    mysql.SelectResult(sql, (err, result) => {
      if (err) {
        return res.json({
          msg: err,
        })
      }
      const data = DataModeling(result, 'mp_')
      res.json({
        msg: 'success',
        data: data,
      })
    })
  } catch (error) {
    res.json({
      msg: error,
    })
  }
})

router.post('/getproductbycategory', (req, res) => {
  try {
    let branchid = req.session.branchid
    let category = req.body.category

    let sql = `SELECT pi_productid as productid, pi_branchid as branchid, mp_description as productname, 
                mp_price as price, mp_category as category, pi_quantity as currentstock
                FROM product_inventory AS pi
                INNER JOIN master_product AS mp
                ON pi.pi_productid = mp.mp_productid WHERE pi_branchid = '${branchid}' AND mp_category = '${category}'; `

    mysql.SelectResult(sql, (err, result) => {
      if (err) {
        return res.json({
          msg: err,
        })
      }
      res.json({
        msg: 'success',
        data: result,
      })
    })
  } catch (error) {
    res.json({
      msg: error,
    })
  }
})

router.post('/getbyproductname', (req, res) => {
  try {
    let branchid = req.session.branchid
    let productid = req.body.productid

    let sql = `SELECT pi_productid as productid, pi_branchid as branchid, 
                mp_price as price, mp_category as category, pi_quantity as currentstock
                FROM product_inventory AS pi
                INNER JOIN master_product AS mp
                ON pi.pi_productid = mp.mp_productid WHERE pi_branchid = '${branchid}' AND mp_productid = '${productid}'; `

    mysql.SelectResult(sql, (err, result) => {
      if (err) {
        return res.json({
          msg: err,
        })
      }
      res.json({
        msg: 'success',
        data: result,
      })
    })
  } catch (error) {
    res.json({
      msg: error,
    })
  }
})

router.post('/bulk-upload', async (req, res) => {
  try {
    const { excel } = req.body
    let loglevel = ''
    let source = ''
    let message = ''
    let user = ''

    async function excelDataSave(excel) {
      let branchid = []
      let queries = []

      let master_branch_result = await SelectAll(
        Master.master_branch.tablename,
        Master.master_branch.prefix_,
      )

      master_branch_result.forEach((item, index) => {
        let id = item.branchid
        branchid.push(id)

        console.log(`Branch ID: ${id}`)
      })

      let raw_data = JSON.parse(excel)

      // Data extraction from excel and preparing queries for insertion
      for (let i = 0; i < raw_data.length; i++) {
        const { product_name, category_id, product_price, product_sku, product_cost, weight } = raw_data[i]
        // console.log(product_name, category_id, product_price, product_sku, product_cost)

        let dataproductprice = []
        let datacategory = []
        let data = []
        let description = `${product_name} (${weight})`
        let price = product_price
        let productimage = ''
        let barcode = product_sku
        let category = category_id
        let cost = product_cost ? product_cost : 0.0
        let status = dictionary.GetValue(dictionary.ACT())
        let createdby = req.session.employeeid
        let createdate = helper.GetCurrentDatetime()
        let quantity = 0
        let productid = ''
        let previousprice = 0
        let pricechange = 0
        let pricechangedate = ''

        //#region GENERAL SAVE

        // Check if product already exists
        console.log(`Product Checking: ${description}, ${category}`)
        let sql_master_category_check = await Query(
          `select mc_categorycode from master_category where mc_categoryname = ? OR mc_categorycode = ?`,
          [category, category],
          'mp_');

        console.log(`Category Check Result: ${sql_master_category_check}`)
        const { mc_categorycode } = sql_master_category_check[0];
        console.log(`Category Check: ${mc_categorycode}`, sql_master_category_check);

        if (!mc_categorycode) {
          console.log(`Category does not exist: ${category}`)
          continue
        }

        let sql_check = `select * from master_product where mp_description = ? and mp_category = ?`
        let product_check_exist = await Check(sql_check, [description, mc_categorycode])

        console.log(`Product Check: ${product_check_exist}`)

        if (product_check_exist) {
          console.log(`Product already exists: ${description}, ${mc_categorycode}`)
          continue
        } else {
          let insert_master_product_sql = helper.InsertStatementTransCommit(
            Master.master_product.tablename,
            Master.master_product.prefix,
            Master.master_product.insertColumns,
          )

          let insert_master_product = await Query(insert_master_product_sql, [
            description,
            price,
            mc_categorycode,
            barcode,
            productimage,
            status,
            createdby,
            createdate,
            cost,
          ])

          productid = insert_master_product.insertId
          console.log(`Inserted Product ID: ${productid}`)

          // Insert product inventory for each branch
          branchid.forEach(async (branchId) => {
            let inventoryid = `${productid}${branchId}`
            let check_inventory = `SELECT * FROM product_inventory WHERE pi_productid= ? AND pi_branchid= ?`

            let inventory_check_exist = await Check(check_inventory, [productid, branchId])
            if (inventory_check_exist) {
              console.log(`Product Exists: ${productid} and branchid: ${branchId}`)
              return
            } else {
              let productinventory = [inventoryid, productid, branchId, quantity, mc_categorycode]
              let insert_product_inventory_sql = helper.InsertStatementTransCommit(
                Product.product_inventory.tablename,
                Product.product_inventory.prefix,
                ['inventoryid', 'productid', 'branchid', 'quantity', 'category'],
              )

              queries.push({ sql: insert_product_inventory_sql, values: productinventory })

              console.log(
                `Product inventory added for productid: ${productid} and branchid: ${branchId}`,
              )
              loglevel = dictionary.INF()
              source = dictionary.MSTR()
              message = `${dictionary.GetValue(
                dictionary.INSD(),
              )} -  [Product Inventory] [ID: ${inventoryid}, Product ID: ${productid}, Branch: ${branchId}, Quantity: ${quantity}]`
              user = req.session.employeeid

              Logger(loglevel, source, message, user)
            }
          })

          // Check if product price record already exists
          let check_data = `select * from product_price where pp_product_id=?`
          let product_price_check_exist = await Check(check_data, [productid])

          if (product_price_check_exist) {
            return
          }

          let product_price_data = [
            productid,
            description,
            barcode,
            productimage,
            price,
            mc_categorycode,
            previousprice,
            pricechange,
            pricechangedate,
            status,
            createdby,
            createdate,
          ]

          let insert_product_price_sql = helper.InsertStatementTransCommit(
            Product.product_price.tablename,
            Product.product_price.prefix,
            Product.product_price.insertColumns,
          )
          queries.push({ sql: insert_product_price_sql, values: product_price_data })

          loglevel = dictionary.INF()
          source = dictionary.MSTR()
          message = `${dictionary.GetValue(
            dictionary.INSD(),
          )} -  [Product Price] Product ID:${productid}, Name:${description}]`
          user = createdby ? createdby : req.session.employeeid

          Logger(loglevel, source, message, user)

          loglevel = dictionary.INF()
          source = dictionary.MSTR()
          message = `${dictionary.GetValue(dictionary.INSD())} -  [${'Master Products'}]`
          user = createdby ? createdby : req.session.employeeid

          Logger(loglevel, source, message, user)
        }

        //#endregion
      }

      await Transaction(queries)

      res.status(200).json({
        msg: 'success',
      })
    }

    await excelDataSave(excel)
  } catch (error) {
    console.error('Error processing bulk upload:', error)
    res.status(500).json({
      msg: error,
    })
  }
})
